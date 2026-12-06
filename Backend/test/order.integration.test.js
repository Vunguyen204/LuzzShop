const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const crypto = require("node:crypto");
const mysql = require("mysql2/promise");
const jwt = require("jsonwebtoken");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const testDatabase = `luzzshop_it_${process.pid}_${Date.now()}`;
if (!/^luzzshop_it_\d+_\d+$/.test(testDatabase)) throw new Error("Unsafe test database name");

let adminConnection;
let db;
let server;
let baseUrl;
let userToken;
let otherUserToken;
let adminToken;

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const orderBody = (productId, variantId, quantity, overrides = {}) => ({
  full_name: "Integration Test",
  phone: "0900000000",
  address: "Test address",
  payment_method: "CARD",
  total_amount: 1,
  items: [{
    product_id: productId,
    variant_id: variantId,
    quantity,
    price: 1,
    product_name: "Tampered client name",
  }],
  ...overrides,
});

const request = async (url, options = {}) => {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (url === "/api/orders" && options.method === "POST" && !headers["X-Checkout-Token"]) {
    headers["X-Checkout-Token"] = crypto.randomUUID();
  }
  const response = await fetch(`${baseUrl}${url}`, {
    ...options,
    headers,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const stockOf = async (variantId) => {
  const [rows] = await db.query("SELECT stock FROM product_variants WHERE variant_id = ?", [variantId]);
  return Number(rows[0].stock);
};

const checkoutState = async () => {
  const [[counts]] = await db.query(
    "SELECT (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM order_details) AS details",
  );
  const [stocks] = await db.query("SELECT variant_id, stock FROM product_variants ORDER BY variant_id");
  return { counts, stocks };
};

before(async () => {
  adminConnection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });
  await adminConnection.query(`CREATE DATABASE \`${testDatabase}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  process.env.DB_NAME = testDatabase;
  process.env.JWT_SECRET = "integration-test-secret-not-for-production";

  db = require("../config/db").promise();
  const schema = [
    `CREATE TABLE roles (
      role_id INT PRIMARY KEY,
      role_name VARCHAR(50) NOT NULL
    ) ENGINE=InnoDB`,
    `CREATE TABLE users (
      user_id INT PRIMARY KEY,
      full_name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL, session_version INT UNSIGNED NOT NULL DEFAULT 0,
      phone VARCHAR(20),
      address TEXT,
      role_id INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`,
    `CREATE TABLE brands (
      brand_id INT PRIMARY KEY,
      brand_name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL,
      logo_url VARCHAR(255),
      status TINYINT DEFAULT 1
    ) ENGINE=InnoDB`,
    `CREATE TABLE products (
      product_id INT PRIMARY KEY,
      brand_id INT,
      product_name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL,
      sku VARCHAR(100),
      price DECIMAL(15,2) NOT NULL,
      image_url VARCHAR(255),
      status TINYINT NOT NULL DEFAULT 1
    ) ENGINE=InnoDB`,
    `CREATE TABLE product_variants (
      variant_id INT PRIMARY KEY,
      product_id INT NOT NULL,
      color VARCHAR(100),
      size VARCHAR(100),
      stock INT NOT NULL,
      status TINYINT NOT NULL DEFAULT 1,
      image_url VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`,
    `CREATE TABLE orders (
      order_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      full_name VARCHAR(255) NOT NULL,
      phone VARCHAR(30) NOT NULL,
      total_amount DECIMAL(15,2) NOT NULL,
      status VARCHAR(30) NOT NULL,
      shipping_address TEXT NOT NULL,
      note TEXT,
      payment_method VARCHAR(30) NOT NULL,
      checkout_token CHAR(36) NULL UNIQUE,
      order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT
    ) ENGINE=InnoDB`,
    `CREATE TABLE order_details (
      order_detail_id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NOT NULL,
      product_id INT NOT NULL,
      variant_id INT NULL,
      product_name VARCHAR(255) NOT NULL,
      sku VARCHAR(100),
      image_url VARCHAR(500),
      color VARCHAR(100),
      size VARCHAR(100),
      quantity INT NOT NULL,
      price DECIMAL(15,2) NOT NULL,
      subtotal DECIMAL(15,2) NOT NULL
    ) ENGINE=InnoDB`,
  ];
  for (const statement of schema) await db.query(statement);

  await db.query("INSERT INTO roles VALUES (1, 'Admin'), (2, 'User')");
  await db.query(
    `INSERT INTO users (user_id, full_name, email, password, role_id) VALUES
     (1, 'Admin', 'admin@test.local', 'unused', 1),
     (2, 'User', 'user@test.local', 'unused', 2),
     (3, 'Other User', 'other@test.local', 'unused', 2)`,
  );
  const lockMigration = async (direction) => db.query(await readFile(path.join(__dirname, "..", "..", "Database",
    "migrations", `013_add_user_account_lock.${direction}.sql`), "utf8"));
  const beforeLockMigration = (await db.query("SELECT * FROM users ORDER BY user_id"))[0];
  const beforeLockDDL = (await db.query("SHOW CREATE TABLE users"))[0];
  await lockMigration("up");
  assert.deepEqual((await db.query("SELECT * FROM users ORDER BY user_id"))[0],
    beforeLockMigration.map((row) => ({ ...row, is_locked: 0 })));
  await lockMigration("down");
  assert.deepEqual((await db.query("SELECT * FROM users ORDER BY user_id"))[0], beforeLockMigration);
  assert.deepEqual((await db.query("SHOW CREATE TABLE users"))[0], beforeLockDDL);
  await lockMigration("up");
  await db.query("INSERT INTO brands (brand_id, brand_name, slug) VALUES (1, 'Test Brand', 'test-brand')");
  await db.query(
    `INSERT INTO products (product_id, brand_id, product_name, slug, sku, price, image_url, status) VALUES
     (101, 1, 'Guest Product', 'guest-product', 'GUEST-1', 125000.55, 'guest.jpg', 1),
     (102, 1, 'User Product', 'user-product', 'USER-1', 200000.00, 'user.jpg', 1),
     (103, 1, 'Race Product', 'race-product', 'RACE-1', 300000.00, 'race.jpg', 1),
     (104, 1, 'Cancel Product', 'cancel-product', 'CANCEL-1', 400000.00, 'cancel.jpg', 1),
     (105, 1, 'Admin Product', 'admin-product', 'ADMIN-1', 500000.00, 'admin.jpg', 1),
     (106, 1, 'Disabled Product', 'disabled-product', 'OFF-1', 600000.00, 'off.jpg', 0)`,
  );
  await db.query(
    `INSERT INTO product_variants (variant_id, product_id, color, size, stock, image_url) VALUES
     (201, 101, 'Black', 'M', 5, 'guest-v.jpg'),
     (202, 102, 'Blue', 'L', 3, 'user-v.jpg'),
     (203, 103, 'Red', 'S', 1, 'race-v.jpg'),
     (204, 104, 'White', 'M', 5, 'cancel-v.jpg'),
     (205, 105, 'Green', 'L', 4, 'admin-v.jpg'),
     (206, 106, 'Gray', 'M', 2, 'off-v.jpg'),
     (207, 105, 'Yellow', 'XL', 2, 'terminal-v.jpg'),
     (208, 105, 'Orange', 'A', 1, 'lock-a.jpg'),
     (209, 105, 'Purple', 'B', 1, 'lock-b.jpg')`,
  );

  userToken = jwt.sign({ id: 2, session_version: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });
  otherUserToken = jwt.sign({ id: 3, session_version: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });
  adminToken = jwt.sign({ id: 1, session_version: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });

  const app = require("../server");
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (db) await db.end();
  if (adminConnection) {
    await adminConnection.query(`DROP DATABASE IF EXISTS \`${testDatabase}\``);
    await adminConnection.end();
  }
});

test("guest COD order uses database price and keeps user_id null", async () => {
  const result = await request("/api/orders", {
    method: "POST",
    body: JSON.stringify(orderBody(101, 201, 2)),
  });
  assert.equal(result.status, 200);
  assert.equal(Number(result.body.total_amount), 250001.1);
  const [orders] = await db.query("SELECT user_id, total_amount, payment_method FROM orders WHERE order_id = ?", [result.body.order_id]);
  assert.equal(orders[0].user_id, null);
  assert.equal(Number(orders[0].total_amount), 250001.1);
  assert.equal(orders[0].payment_method, "COD");
  const [details] = await db.query("SELECT product_name, price, subtotal FROM order_details WHERE order_id = ?", [result.body.order_id]);
  assert.equal(details[0].product_name, "Guest Product");
  assert.equal(Number(details[0].price), 125000.55);
  assert.equal(Number(details[0].subtotal), 250001.1);
  assert.equal(await stockOf(201), 3);
});

test("checkout token makes accidental retries idempotent", async () => {
  const checkoutToken = crypto.randomUUID();
  const options = {
    method: "POST",
    headers: { "X-Checkout-Token": checkoutToken },
    body: JSON.stringify(orderBody(101, 201, 1)),
  };
  const first = await request("/api/orders", options);
  assert.equal(first.status, 200);
  const committed = await checkoutState();
  await db.query("UPDATE product_variants SET status = 0 WHERE variant_id = ?", [201]);
  let retry;
  try {
    retry = await request("/api/orders", options);
    assert.deepEqual(await checkoutState(), committed);
  } finally {
    await db.query("UPDATE product_variants SET status = 1 WHERE variant_id = ?", [201]);
  }
  assert.equal(retry.status, 200);
  assert.equal(retry.body.duplicate, true);
  assert.equal(retry.body.order_id, first.body.order_id);
  const [[count]] = await db.query("SELECT COUNT(*) AS count FROM orders WHERE checkout_token = ?", [checkoutToken]);
  assert.equal(Number(count.count), 1);
  assert.equal(await stockOf(201), 2);
});

test("checkout validates recipient data and rejects invalid authentication instead of downgrading to guest", async () => {
  const invalidName = await request("/api/orders", {
    method: "POST", body: JSON.stringify(orderBody(101, 201, 1, { full_name: "X" })),
  });
  const invalidPhone = await request("/api/orders", {
    method: "POST", body: JSON.stringify(orderBody(101, 201, 1, { phone: "abc" })),
  });
  const invalidAddress = await request("/api/orders", {
    method: "POST", body: JSON.stringify(orderBody(101, 201, 1, { address: "short" })),
  });
  const invalidToken = await request("/api/orders", {
    method: "POST",
    headers: { Authorization: "Bearer invalid-token" },
    body: JSON.stringify(orderBody(101, 201, 1)),
  });
  assert.equal(invalidName.status, 400);
  assert.equal(invalidPhone.status, 400);
  assert.equal(invalidAddress.status, 400);
  assert.equal(invalidToken.status, 401);
});

test("authenticated order derives owner from JWT and validates variant, status, quantity and stock", async () => {
  const valid = await request("/api/orders", {
    method: "POST", headers: auth(userToken),
    body: JSON.stringify(orderBody(102, 202, 1, { user_id: 3 })),
  });
  assert.equal(valid.status, 200);
  const [orders] = await db.query("SELECT user_id FROM orders WHERE order_id = ?", [valid.body.order_id]);
  assert.equal(orders[0].user_id, 2);

  const rejectedInputs = [
    orderBody(101, 202, 1),
    orderBody(102, 202, 99),
    orderBody(102, 202, 0),
    orderBody(106, 206, 1),
  ];
  const state = await checkoutState();
  for (const body of rejectedInputs) {
    const rejected = await request("/api/orders", { method: "POST", body: JSON.stringify(body) });
    assert.equal(rejected.status, 400);
    assert.deepEqual(await checkoutState(), state);
  }
  assert.equal(await stockOf(202), 2);
  assert.equal(await stockOf(206), 2);
});

test("a variant disabled after cart selection rejects direct checkout and mixed orders without writes", async () => {
  const selected = orderBody(102, 202, 1);
  const mixed = { ...selected, items: [...selected.items, ...orderBody(101, 201, 1).items] };
  assert.ok(await stockOf(202) > 0);
  await db.query("UPDATE product_variants SET status = 0 WHERE variant_id = ?", [202]);
  try {
    const state = await checkoutState();
    for (const [body, headers] of [[selected, {}], [mixed, auth(userToken)]]) {
      const rejected = await request("/api/orders", { method: "POST", headers, body: JSON.stringify(body) });
      assert.equal(rejected.status, 400);
      assert.equal(rejected.body.message, "Sản phẩm hoặc biến thể không còn khả dụng");
      assert.deepEqual(await checkoutState(), state);
    }
  } finally {
    await db.query("UPDATE product_variants SET status = 1 WHERE variant_id = ?", [202]);
  }
});

test("two concurrent requests cannot oversell a one-unit variant", async () => {
  const payload = JSON.stringify(orderBody(103, 203, 1));
  const results = await Promise.all([
    request("/api/orders", { method: "POST", body: payload }),
    request("/api/orders", { method: "POST", body: payload }),
  ]);
  assert.deepEqual(results.map((item) => item.status).sort(), [200, 400]);
  assert.equal(await stockOf(203), 0);
  const [rows] = await db.query("SELECT COUNT(*) AS count FROM order_details WHERE variant_id = 203");
  assert.equal(Number(rows[0].count), 1);
});

test("concurrent retries with one checkout token create one order and decrement stock once", async () => {
  const checkoutToken = crypto.randomUUID();
  const options = {
    method: "POST",
    headers: { "X-Checkout-Token": checkoutToken },
    body: JSON.stringify(orderBody(101, 201, 1)),
  };
  const results = await Promise.all([request("/api/orders", options), request("/api/orders", options)]);
  assert.deepEqual(results.map((item) => item.status).sort(), [200, 200]);
  assert.equal(results.filter((item) => item.body.duplicate === true).length, 1);
  assert.equal(new Set(results.map((item) => item.body.order_id)).size, 1);
  assert.equal(await stockOf(201), 1);
  const [[orderCount]] = await db.query("SELECT COUNT(*) count FROM orders WHERE checkout_token = ?", [checkoutToken]);
  assert.equal(Number(orderCount.count), 1);
});

test("opposite cart item order uses deterministic locks without deadlock", async () => {
  const first = orderBody(105, 208, 1);
  first.items.push({ product_id: 105, variant_id: 209, quantity: 1 });
  const second = orderBody(105, 209, 1);
  second.items.push({ product_id: 105, variant_id: 208, quantity: 1 });
  const results = await Promise.all([
    request("/api/orders", { method: "POST", body: JSON.stringify(first) }),
    request("/api/orders", { method: "POST", body: JSON.stringify(second) }),
  ]);
  assert.deepEqual(results.map((item) => item.status).sort(), [200, 400]);
  assert.equal(await stockOf(208), 0);
  assert.equal(await stockOf(209), 0);
  const [[details]] = await db.query("SELECT COUNT(*) count FROM order_details WHERE variant_id IN (208,209)");
  assert.equal(Number(details.count), 2);
});

test("owner can cancel once, stock is restored once, and another user is forbidden", async () => {
  const created = await request("/api/orders", {
    method: "POST", headers: auth(userToken), body: JSON.stringify(orderBody(104, 204, 2)),
  });
  assert.equal(created.status, 200);
  assert.equal(await stockOf(204), 3);

  const forbiddenView = await request(`/api/orders/${created.body.order_id}`, { headers: auth(otherUserToken) });
  const forbiddenCancel = await request(`/api/orders/${created.body.order_id}/cancel`, { method: "PATCH", headers: auth(otherUserToken), body: "{}" });
  assert.equal(forbiddenView.status, 403);
  assert.equal(forbiddenCancel.status, 403);
  assert.equal(await stockOf(204), 3);

  const cancellationResults = await Promise.all([
    request(`/api/orders/${created.body.order_id}/cancel`, { method: "PATCH", headers: auth(userToken), body: "{}" }),
    request(`/api/orders/${created.body.order_id}/cancel`, { method: "PATCH", headers: auth(userToken), body: "{}" }),
  ]);
  assert.deepEqual(cancellationResults.map((item) => item.status).sort(), [200, 400]);
  const repeated = await request(`/api/orders/${created.body.order_id}/cancel`, { method: "PATCH", headers: auth(userToken), body: "{}" });
  assert.equal(repeated.status, 400);
  assert.equal(await stockOf(204), 5);
  const [orders] = await db.query("SELECT status FROM orders WHERE order_id = ?", [created.body.order_id]);
  assert.equal(orders[0].status, "Cancelled");
});

test("admin can view and update orders; user cannot use admin endpoints", async () => {
  const created = await request("/api/orders", {
    method: "POST", headers: auth(userToken), body: JSON.stringify(orderBody(105, 205, 2)),
  });
  assert.equal(created.status, 200);
  assert.equal(await stockOf(205), 2);

  const userList = await request("/api/orders", { headers: auth(userToken) });
  const userUpdate = await request(`/api/orders/${created.body.order_id}/status`, {
    method: "PUT", headers: auth(userToken), body: JSON.stringify({ status: "Completed" }),
  });
  assert.equal(userList.status, 403);
  assert.equal(userUpdate.status, 403);

  const adminList = await request("/api/orders", { headers: auth(adminToken) });
  const adminView = await request(`/api/orders/${created.body.order_id}`, { headers: auth(adminToken) });
  const confirmed = await request(`/api/orders/${created.body.order_id}/status`, {
    method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status: "Confirmed" }),
  });
  const cancelled = await request(`/api/orders/${created.body.order_id}/status`, {
    method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status: "Cancelled" }),
  });
  const repeated = await request(`/api/orders/${created.body.order_id}/status`, {
    method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status: "Cancelled" }),
  });
  assert.equal(adminList.status, 200);
  assert.equal(adminView.status, 200);
  assert.equal(confirmed.status, 200);
  assert.equal(cancelled.status, 200);
  assert.equal(repeated.status, 400);
  assert.equal(await stockOf(205), 4);
});

test("completed and cancelled orders are terminal and cannot restore stock", async () => {
  const created = await request("/api/orders", {
    method: "POST", headers: auth(userToken), body: JSON.stringify(orderBody(105, 207, 1)),
  });
  assert.equal(created.status, 200);
  for (const status of ["Confirmed", "Shipping", "Completed"]) {
    const result = await request(`/api/orders/${created.body.order_id}/status`, {
      method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status }),
    });
    assert.equal(result.status, 200);
  }
  const cancelCompleted = await request(`/api/orders/${created.body.order_id}/status`, {
    method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status: "Cancelled" }),
  });
  const reopenCompleted = await request(`/api/orders/${created.body.order_id}/status`, {
    method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status: "Pending" }),
  });
  assert.equal(cancelCompleted.status, 400);
  assert.equal(reopenCompleted.status, 400);
  assert.equal(await stockOf(207), 1);
});

test("checkout rate limit rejects excessive create-order requests", async () => {
  let limitedResponse = null;
  for (let attempt = 0; attempt < 35 && !limitedResponse; attempt += 1) {
    const response = await request("/api/orders", {
      method: "POST",
      body: JSON.stringify(orderBody(101, 201, 1, { phone: "invalid" })),
    });
    if (response.status === 429) limitedResponse = response;
  }
  assert.equal(limitedResponse?.status, 429);
  assert.match(limitedResponse?.body?.message || "", /quá nhiều yêu cầu/);
});

const addressPath = "/api/me/addresses";
const isolatedAddressPort = Number(process.env.LUZZ_ADDRESS_TEST_PORT);
const addressTestOptions = { skip: !isolatedAddressPort ? "Requires an isolated MariaDB instance" : false };
const savedRecipient = { full_name: "Recipient fixture", phone: "0900000001", address: "42 Fixture address" };
const addressRequest = (method, token, id = "", data) => request(addressPath + id, {
  method, headers: token ? auth(token) : {}, body: data === undefined ? undefined : JSON.stringify(data),
});
const migration = async (direction) => db.query(await readFile(path.join(__dirname, "..", "..", "Database",
  "migrations", `012_create_user_addresses.${direction}.sql`), "utf8"));
async function addressBaseline() {
  const [usersDDL] = await db.query("SHOW CREATE TABLE users");
  const [ordersDDL] = await db.query("SHOW CREATE TABLE orders");
  const [users] = await db.query("SELECT user_id, full_name, phone, address, role_id, session_version FROM users ORDER BY user_id");
  const [orders] = await db.query("SELECT * FROM orders ORDER BY order_id");
  return { usersDDL, ordersDDL, users, orders };
}

test("migration 012 preserves legacy accounts, defaults, ownership and limits under concurrent writes", addressTestOptions, async () => {
  assert.ok(isolatedAddressPort > 1024 && isolatedAddressPort !== 3306);
  const [[target]] = await db.query("SELECT DATABASE() AS name, @@port AS port");
  assert.deepEqual(target, { name: testDatabase, port: isolatedAddressPort });
  await db.query("UPDATE users SET address = 'Legacy address without phone' WHERE user_id = 2");
  const baseline = await addressBaseline();
  await migration("up");
  assert.deepEqual(await addressBaseline(), baseline);
  await migration("down");
  assert.deepEqual(await addressBaseline(), baseline);
  assert.equal((await db.query("SHOW TABLES LIKE 'user_addresses'"))[0].length, 0);
  await migration("up");

  for (const [method, suffix, data] of [
    ["GET", "", undefined], ["POST", "", savedRecipient], ["PATCH", "/1", { phone: savedRecipient.phone }],
    ["DELETE", "/1", undefined], ["PUT", "/1/default", undefined],
  ]) assert.equal((await addressRequest(method, null, suffix, data)).status, 401);
  assert.deepEqual((await addressRequest("GET", userToken)).body, { items: [] });
  for (const invalid of [
    { ...savedRecipient, full_name: "x" }, { ...savedRecipient, phone: "+" + "1".repeat(20) },
    { ...savedRecipient, address: "x".repeat(1001) }, { ...savedRecipient, user_id: 3 },
    { ...savedRecipient, is_default: 1 },
  ]) assert.equal((await addressRequest("POST", userToken, "", invalid)).status, 400);

  const first = await addressRequest("POST", userToken, "", savedRecipient);
  assert.equal(first.status, 201);
  assert.equal(first.body.is_default, 1);
  const id = first.body.address_id;
  for (const token of [otherUserToken, adminToken]) {
    assert.deepEqual((await addressRequest("GET", token)).body, { items: [] });
    for (const [method, suffix, data] of [
      ["PATCH", `/${id}`, { phone: savedRecipient.phone }], ["PUT", `/${id}/default`], ["DELETE", `/${id}`],
    ]) {
      const outside = await addressRequest(method, token, suffix, data);
      assert.equal(outside.status, 404);
      const absent = await addressRequest(method, token, suffix.replace(String(id), "2147483647"), data);
      assert.deepEqual(outside, absent);
    }
  }
  const patched = await addressRequest("PATCH", userToken, `/${id}`, { full_name: "Edited fixture name" });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.full_name, "Edited fixture name");
  assert.equal(patched.body.phone, savedRecipient.phone);
  assert.equal((await addressRequest("PATCH", userToken, `/${id}`, { phone: "" })).status, 400);
  const creates = await Promise.all(Array.from({ length: 8 }, () => addressRequest("POST", userToken, "", savedRecipient)));
  assert.equal(creates.filter((result) => result.status === 201).length, 4);
  assert.equal(creates.filter((result) => result.status === 409).length, 4);
  const children = creates.filter((result) => result.status === 201).map((result) => result.body.address_id);
  await assert.rejects(db.execute("UPDATE user_addresses SET is_default = 1 WHERE address_id = ?", [children[0]]),
    { code: "ER_DUP_ENTRY" });
  const defaults = await Promise.all(children.map((child) => addressRequest("PUT", userToken, `/${child}/default`)));
  assert.ok(defaults.every((result) => result.status === 200));
  const list = async () => (await addressRequest("GET", userToken)).body.items;
  const items = await list();
  assert.equal(items.length, 5);
  assert.equal(items.filter((item) => item.is_default).length, 1);
  assert.equal((await addressRequest("DELETE", userToken, `/${items[0].address_id}`)).status, 204);
  const remaining = await list();
  assert.equal(remaining[0].is_default, 1);
  assert.equal(remaining[0].address_id, Math.min(...remaining.map((item) => item.address_id)));
  for (const item of remaining) assert.equal((await addressRequest("DELETE", userToken, `/${item.address_id}`)).status, 204);
  assert.deepEqual(await list(), []);
  assert.deepEqual(await addressBaseline(), baseline);
});

test("saved-address checkout uses server snapshot, rejects unavailable addresses and replays after deletion", addressTestOptions, async () => {
  assert.ok(isolatedAddressPort > 1024 && isolatedAddressPort !== 3306);
  const [[target]] = await db.query("SELECT DATABASE() AS name, @@port AS port");
  assert.deepEqual(target, { name: testDatabase, port: isolatedAddressPort });
  require("../middleware/orderRateLimit").resetOrderRateLimitForTests();
  await db.query("INSERT INTO product_variants (variant_id, product_id, stock) VALUES (210, 101, 10)");
  const own = (await addressRequest("POST", userToken, "", savedRecipient)).body.address_id;
  const outside = (await addressRequest("POST", otherUserToken, "", savedRecipient)).body.address_id;
  const removed = (await addressRequest("POST", userToken, "", savedRecipient)).body.address_id;
  assert.equal((await addressRequest("DELETE", userToken, `/${removed}`)).status, 204);
  const order = (token, id, key = crypto.randomUUID()) => request("/api/orders", {
    method: "POST", headers: { ...(token ? auth(token) : {}), "X-Checkout-Token": key },
    body: JSON.stringify(orderBody(101, 210, 1, { address_id: id, full_name: {}, phone: "bad", address: "override" })),
  });
  const baseline = await checkoutState();
  assert.equal((await order(null, own)).status, 400);
  assert.equal((await order(userToken, null)).status, 400);
  const forbidden = await order(userToken, outside);
  assert.equal(forbidden.status, 404);
  assert.deepEqual(forbidden, await order(userToken, removed));
  assert.deepEqual(await checkoutState(), baseline);
  const key = crypto.randomUUID();
  const races = await Promise.all([order(userToken, own, key), order(userToken, own, key)]);
  assert.ok(races.every((result) => result.status === 200));
  assert.equal(races.filter((result) => result.body.duplicate).length, 1);
  assert.equal(races[0].body.order_id, races[1].body.order_id);
  assert.equal(await stockOf(210), 9);
  const id = races[0].body.order_id;
  const shipping = async () => (await db.execute(
    "SELECT user_id, full_name, phone, shipping_address FROM orders WHERE order_id = ?", [id],
  ))[0][0];
  const snapshot = { user_id: 2, full_name: savedRecipient.full_name, phone: savedRecipient.phone,
    shipping_address: savedRecipient.address };
  assert.deepEqual(await shipping(), snapshot);
  const committed = await checkoutState();
  assert.equal((await addressRequest("PATCH", userToken, `/${own}`, { address: "Other fixture location" })).status, 200);
  assert.equal((await order(userToken, own, key)).body.duplicate, true);
  assert.equal((await addressRequest("DELETE", userToken, `/${own}`)).status, 204);
  const replay = await order(userToken, own, key);
  assert.equal(replay.body.duplicate, true);
  assert.equal(replay.body.order_id, id);
  assert.equal((await order(otherUserToken, outside, key)).status, 409);
  assert.deepEqual(await shipping(), snapshot);
  assert.deepEqual(await checkoutState(), committed);
  const manual = await request("/api/orders", {
    method: "POST", headers: auth(userToken), body: JSON.stringify(orderBody(101, 210, 1)),
  });
  assert.equal(manual.status, 200);
  assert.deepEqual((await addressRequest("GET", userToken)).body, { items: [] });
  await assert.rejects(db.query("DELETE FROM users WHERE user_id = 2"), { code: "ER_ROW_IS_REFERENCED_2" });
  await db.query("DELETE FROM users WHERE user_id = 3 AND NOT EXISTS (SELECT 1 FROM orders WHERE user_id = 3)");
  const [[{ count }]] = await db.query("SELECT COUNT(*) AS count FROM user_addresses WHERE user_id = 3");
  assert.equal(Number(count), 0);
  const beforeDown = await addressBaseline();
  await migration("down");
  assert.deepEqual(await addressBaseline(), beforeDown);
});

test("account lock revokes sessions and serializes with promotion and in-flight checkout", addressTestOptions, async () => {
  assert.ok(isolatedAddressPort > 1024 && isolatedAddressPort !== 3306);
  const [[target]] = await db.query("SELECT DATABASE() AS name, @@port AS port");
  assert.deepEqual(target, { name: testDatabase, port: isolatedAddressPort });
  require("../middleware/orderRateLimit").resetOrderRateLimitForTests();
  await db.query("INSERT INTO users (user_id, full_name, email, password, role_id) VALUES (6,'Fixture','lock@example.test','unused',2),(7,'Fixture','race@example.test','unused',2)");
  await migration("up");
  await db.query(await readFile(path.join(__dirname, "..", "..", "Database", "migrations", "009_create_product_reviews.up.sql"), "utf8"));
  await db.query("INSERT INTO user_addresses(user_id,full_name,phone,address,is_default) VALUES(6,'Fixture','0900000000','Fixture address',1)");
  await db.query("INSERT INTO product_reviews(user_id,product_id,rating,comment) VALUES(6,101,5,'Fixture')");
  const preserved = async () => Promise.all(["user_addresses", "product_reviews"].map(async (table) => (await db.query("SELECT * FROM " + table))[0]));
  const dataBefore = await preserved();
  const session = (id, version = 0) => jwt.sign({ id, session_version: version }, process.env.JWT_SECRET);
  const lock = (id, state, token = adminToken) => request(`/api/users/${id}/lock-status`, {
    method: "PUT", headers: token ? auth(token) : {}, body: JSON.stringify({ is_locked: state }),
  });
  const role = (id) => request(`/api/users/${id}/role`, {
    method: "PUT", headers: auth(adminToken), body: JSON.stringify({ role_id: 1 }),
  });
  const state = async (id) => (await db.execute("SELECT role_id, is_locked, session_version FROM users WHERE user_id = ?", [id]))[0][0];
  assert.equal((await lock(6, true, null)).status, 401);
  assert.equal((await lock(6, true, session(6))).status, 403);
  assert.equal((await lock(1, true)).status, 409);
  assert.equal((await lock(6, 1)).status, 400);
  assert.equal((await lock(6, true)).status, 200);
  assert.equal((await lock(6, true)).status, 200);
  assert.deepEqual(await state(6), { role_id: 2, is_locked: 1, session_version: 1 });
  assert.equal((await role(6)).status, 409);
  assert.equal((await request("/api/orders/user/6", { headers: auth(session(6)) })).status, 401);
  const place = (token) => request("/api/orders", {
    method: "POST", headers: auth(token), body: JSON.stringify(orderBody(101, 201, 1)),
  });
  const baseline = await checkoutState();
  assert.equal((await place(session(6))).status, 401);
  assert.equal((await lock(6, false)).status, 200);
  assert.equal((await lock(6, false)).status, 200);
  assert.deepEqual(await state(6), { role_id: 2, is_locked: 0, session_version: 2 });
  assert.equal((await place(session(6))).status, 401);
  assert.deepEqual(await checkoutState(), baseline);
  const race = await Promise.all([lock(7, true), role(7)]);
  assert.deepEqual(race.map((result) => result.status).sort(), [200, 409]);
  const raced = await state(7);
  assert.ok(raced.role_id !== 1 || raced.is_locked === 0);

  const blocker = await db.getConnection();
  let checkout;
  try {
    await blocker.beginTransaction();
    const [[{ thread }]] = await blocker.query("SELECT CONNECTION_ID() AS thread");
    await blocker.execute("UPDATE users SET is_locked = 1, session_version = session_version + 1 WHERE user_id = 6");
    checkout = place(session(6, 2));
    let waiting = false;
    for (let attempt = 0; attempt < 40 && !waiting; attempt++) {
      const [[{ n }]] = await db.execute(`SELECT COUNT(*) AS n FROM information_schema.INNODB_LOCK_WAITS w
        JOIN information_schema.INNODB_TRX t ON t.trx_id = w.blocking_trx_id WHERE t.trx_mysql_thread_id = ?`, [thread]);
      waiting = Number(n) > 0;
      if (!waiting) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(waiting, "Checkout must pass middleware and wait for the locked account row");
    await blocker.commit();
  } finally {
    await blocker.rollback();
    blocker.release();
  }
  assert.equal((await checkout).status, 401);
  assert.deepEqual(await checkoutState(), baseline);
  assert.deepEqual(await preserved(), dataBefore);
});
