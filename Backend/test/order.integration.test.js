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
const isolatedAddressPort = Number(process.env.LUZZ_ADDRESS_TEST_PORT);
if (process.env.DB_HOST !== "127.0.0.1" || isolatedAddressPort <= 1024 || isolatedAddressPort === 3306 ||
    Number(process.env.DB_PORT) !== isolatedAddressPort) throw new Error("Requires isolated MariaDB on loopback");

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
  shipping_scope: "VN",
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
  const { autoQuote = true, ...httpOptions } = options;
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (url === "/api/orders" && options.method === "POST") {
    if (!headers["X-Checkout-Token"]) headers["X-Checkout-Token"] = crypto.randomUUID();
    const input = JSON.parse(options.body || "{}");
    if (autoQuote && !Object.hasOwn(input, "quote_fingerprint")) {
      const quote = await request("/api/orders/shipping-quote", { ...httpOptions, headers });
      if (quote.status === 200) httpOptions.body = JSON.stringify({ ...input, quote_fingerprint: quote.body.quote_fingerprint });
    }
  }
  const response = await fetch(`${baseUrl}${url}`, {
    ...httpOptions,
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
    "SELECT (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM order_details) AS details, (SELECT COUNT(*) FROM inventory_movements) AS movements",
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
  const [[target]] = await db.query("SELECT DATABASE() AS name, @@port AS port");
  assert.deepEqual(target, { name: testDatabase, port: isolatedAddressPort });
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
      variant_id INT AUTO_INCREMENT PRIMARY KEY,
      product_id INT NOT NULL,
      color VARCHAR(100),
      size VARCHAR(100),
      stock INT NULL DEFAULT 0,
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

  const shippingMigration = async (direction) => {
    const sql = await readFile(path.join(__dirname, "..", "..", "Database", "migrations",
      `014_add_shipping_policy.${direction}.sql`), "utf8");
    for (const statement of sql.split(";").map((part) => part.trim()).filter(Boolean)) {
      await db.query(statement);
    }
  };
  await db.query(`INSERT INTO orders (total_amount,full_name,phone,status,shipping_address,payment_method)
    VALUES (123.45,'Legacy fixture','0900000000','Completed','Legacy address','COD')`);
  const [beforeShipping] = await db.query("SELECT * FROM orders");
  const [beforeShippingDDL] = await db.query("SHOW CREATE TABLE orders");
  await shippingMigration("up");
  const [[legacy]] = await db.query("SELECT subtotal, discount_amount, shipping_fee, shipping_scope, shipping_policy_version, total_amount FROM orders");
  assert.deepEqual(legacy, { subtotal: null, discount_amount: null, shipping_fee: null, shipping_scope: null,
    shipping_policy_version: null, total_amount: "123.45" });
  await assert.rejects(db.query("UPDATE orders SET shipping_fee=0"), { errno: 4025 });
  await assert.rejects(db.query("INSERT INTO shipping_policy (policy_id,flat_fee,free_shipping_threshold,is_active) VALUES (2,0,0,1)"), { errno: 4025 });
  await shippingMigration("down");
  assert.deepEqual((await db.query("SELECT * FROM orders"))[0], beforeShipping);
  assert.deepEqual((await db.query("SHOW CREATE TABLE orders"))[0], beforeShippingDDL);
  await shippingMigration("up");
  const voucherMigration = async (direction) => {
    const sql = await readFile(path.join(__dirname, "..", "..", "Database", "migrations", `015_add_order_vouchers.${direction}.sql`), "utf8");
    for (const statement of sql.split(";").map((part) => part.trim()).filter(Boolean)) await db.query(statement);
  };
  const oldOrders = (await db.query("SELECT * FROM orders"))[0];
  await voucherMigration("up");
  const [[oldVoucher]] = await db.query("SELECT voucher_code, voucher_version FROM orders");
  assert.deepEqual(oldVoucher, { voucher_code: null, voucher_version: null });
  await voucherMigration("down");
  assert.deepEqual((await db.query("SELECT * FROM orders"))[0], oldOrders);
  await voucherMigration("up");
  const inventoryMigration = async (direction) => {
    const sql = await readFile(path.join(__dirname, "..", "..", "Database", "migrations",
      `016_inventory_movements.${direction}.sql`), "utf8");
    for (const statement of sql.split(";").map((part) => part.trim()).filter(Boolean)) await db.query(statement);
  };
  const variantDDL = (await db.query("SHOW CREATE TABLE product_variants"))[0];
  const lineDDL = (await db.query("SHOW CREATE TABLE order_details"))[0];
  await inventoryMigration("up");
  await inventoryMigration("down");
  assert.deepEqual((await db.query("SHOW CREATE TABLE product_variants"))[0], variantDDL);
  assert.deepEqual((await db.query("SHOW CREATE TABLE order_details"))[0], lineDDL);
  await inventoryMigration("up");

  const trackingMigration = async (direction) => db.query(await readFile(path.join(__dirname, "..", "..", "Database",
    "migrations", `017_order_status_history.${direction}.sql`), "utf8"));
  const beforeTracking = (await db.query("SELECT * FROM orders"))[0];
  await trackingMigration("up");
  assert.deepEqual((await db.query("SELECT * FROM order_status_history"))[0], []);
  await trackingMigration("down");
  assert.deepEqual((await db.query("SHOW TABLES LIKE 'order_status_history'"))[0], []);
  await trackingMigration("up");
  assert.deepEqual((await db.query("SELECT * FROM orders"))[0], beforeTracking);
  await db.query("DELETE FROM orders WHERE order_id = ?", [beforeShipping[0].order_id]);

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
  assert.equal(Number(result.body.total_amount), 280001.1);
  const [orders] = await db.query("SELECT user_id, total_amount, payment_method FROM orders WHERE order_id = ?", [result.body.order_id]);
  assert.equal(orders[0].user_id, null);
  assert.equal(Number(orders[0].total_amount), 280001.1);
  assert.equal(orders[0].payment_method, "COD");
  const [details] = await db.query("SELECT product_name, price, subtotal FROM order_details WHERE order_id = ?", [result.body.order_id]);
  assert.equal(details[0].product_name, "Guest Product");
  assert.equal(Number(details[0].price), 125000.55);
  assert.equal(Number(details[0].subtotal), 250001.1);
  assert.equal(await stockOf(201), 3);
  assert.deepEqual(await movementRows(201), [["checkout", 5, 3]]);
  const [[link]] = await db.query("SELECT product_id,variant_id FROM order_details WHERE order_id=?", [result.body.order_id]);
  assert.deepEqual(link, { product_id: 101, variant_id: 201 });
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
  assert.deepEqual(await movementRows(201), [["checkout", 5, 3], ["checkout", 3, 2]]);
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
  assert.deepEqual(await movementRows(204), [["checkout", 5, 3], ["cancellation", 3, 5]]);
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

test("tracking records checkout replay and concurrent changes once and protects customer reads", async () => {
  const headers = { ...auth(userToken), "X-Checkout-Token": crypto.randomUUID() };
  const place = () => request("/api/orders", {
    method: "POST", headers, body: JSON.stringify(orderBody(104, 204, 1)),
  });
  const created = await place();
  assert.equal(created.status, 200);
  const id = created.body.order_id;
  assert.equal((await place()).body.duplicate, true);
  const change = (status) => request(`/api/orders/${id}/status`, {
    method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status }),
  });
  assert.equal((await change("Completed")).status, 400);
  const attempts = await Promise.all([change("Confirmed"), change("Confirmed")]);
  assert.equal(attempts.filter((response) => response.status === 200).length, 1);
  assert.ok(attempts.every((response) => [200, 400, 409].includes(response.status)));
  assert.equal((await change("Shipping")).status, 200);
  assert.equal((await change("Completed")).status, 200);
  const url = `/api/orders/${id}/detail?include_tracking=1`;
  assert.equal((await request(url)).status, 401);
  assert.equal((await request(url, { headers: auth(otherUserToken) })).status, 403);
  const { body } = await request(url, { headers: auth(userToken) });
  assert.equal(body.status, "Completed");
  assert.equal(body.items.length, 1);
  assert.deepEqual(body.status_history.map((row) => [row.from_status, row.to_status]),
    [[null, "Pending"], ["Pending", "Confirmed"], ["Confirmed", "Shipping"], ["Shipping", "Completed"]]);
  assert.ok(body.status_history.every((row) => !Object.hasOwn(row, "actor_user_id") && !Object.hasOwn(row, "source")));
  const [stored] = await db.query("SELECT source, actor_user_id FROM order_status_history WHERE order_id=? ORDER BY history_id", [id]);
  assert.deepEqual(stored.map((row) => [row.source, row.actor_user_id]), [["checkout", 2], ["admin", 1], ["admin", 1], ["admin", 1]]);
});

test("tracking journal errors roll back checkout, admin updates and customer cancellation", async () => {
  const place = () => request("/api/orders", {
    method: "POST", headers: auth(userToken), body: JSON.stringify(orderBody(104, 204, 1)),
  });
  const created = await place();
  assert.equal(created.status, 200);
  const id = created.body.order_id;
  const state = await checkoutState();
  await db.query("CREATE TRIGGER reject_history BEFORE INSERT ON order_status_history FOR EACH ROW SIGNAL SQLSTATE '45000'");
  try {
    assert.equal((await place()).status, 500);
    assert.equal((await request(`/api/orders/${id}/status`, {
      method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status: "Confirmed" }),
    })).status, 500);
    assert.equal((await request(`/api/orders/${id}/cancel`, { method: "PATCH", headers: auth(userToken) })).status, 500);
    assert.deepEqual(await checkoutState(), state);
    const { body } = await request(`/api/orders/${id}`, { headers: auth(adminToken) });
    assert.equal(body.order.status, "Pending");
    assert.equal(body.status_history.length, 1);
  } finally {
    await db.query("DROP TRIGGER reject_history");
  }
  const cancel = () => request(`/api/orders/${id}/cancel`, { method: "PATCH", headers: auth(userToken) });
  const results = await Promise.all([cancel(), cancel()]);
  assert.deepEqual(results.map((row) => row.status).sort(), [200, 400]);
  const [events] = await db.query("SELECT from_status,to_status,source FROM order_status_history WHERE order_id=? ORDER BY history_id", [id]);
  assert.deepEqual(events, [
    { from_status: null, to_status: "Pending", source: "checkout" },
    { from_status: "Pending", to_status: "Cancelled", source: "customer" },
  ]);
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
const addressTestOptions = { skip: !isolatedAddressPort ? "Requires an isolated MariaDB instance" : false };
const savedRecipient = { full_name: "Recipient fixture", phone: "0".repeat(10), address: "42 Fixture address" };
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

const quoteFor = (body, headers = {}) => request("/api/orders/shipping-quote", {
  method: "POST", headers, body: JSON.stringify(body),
});
const placeWithQuote = (body, fingerprint, key = crypto.randomUUID()) => request("/api/orders", {
  method: "POST", autoQuote: false, headers: { "X-Checkout-Token": key },
  body: JSON.stringify({ ...body, quote_fingerprint: fingerprint }),
});
const policyPath = "/api/admin/shipping-policy";
const policyRequest = (body, token = adminToken) => request(policyPath, {
  method: body ? "PUT" : "GET", headers: token ? auth(token) : {},
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test("shipping quotes apply the configured threshold at 2999999, 3000000 and 3000001 VND", async () => {
  require("../middleware/orderRateLimit").resetOrderRateLimitForTests();
  const body = orderBody(101, 201, 1, { shipping_fee: 0, discount_amount: 999999, subtotal: 1 });
  const baseline = await checkoutState();
  try {
    for (const [subtotal, fee] of [[2999999, 30000], [3000000, 0], [3000001, 0]]) {
      await db.execute("UPDATE products SET price = ? WHERE product_id = 101", [subtotal]);
      const quote = await quoteFor(body);
      assert.equal(quote.status, 200);
      assert.equal(quote.body.subtotal, subtotal.toFixed(2));
      assert.equal(quote.body.discount_amount, "0.00");
      assert.equal(quote.body.shipping_fee, fee.toFixed(2));
      assert.equal(quote.body.total_amount, (subtotal + fee).toFixed(2));
      assert.equal(quote.body.free_shipping_threshold, "3000000.00");
      assert.match(quote.body.quote_fingerprint, /^[a-f0-9]{64}$/);
      assert.notEqual((await quoteFor({ ...body, address: "Different test address" })).body.quote_fingerprint,
        quote.body.quote_fingerprint);
    }
    assert.equal((await quoteFor({ ...body, shipping_scope: "US" })).status, 400);
    assert.equal((await placeWithQuote({ ...body, shipping_scope: "US" }, "bad")).status, 400);
    assert.deepEqual(await checkoutState(), baseline);
  } finally {
    await db.query("UPDATE products SET price = 125000.55 WHERE product_id = 101");
  }
});

test("policy API protects writes, rejects stale changes and preserves committed quotes", async () => {
  await db.query("INSERT INTO product_variants (variant_id, product_id, stock) VALUES (211,101,2)");
  const initial = (await policyRequest()).body;
  const settings = { flat_fee: 0, free_shipping_threshold: 3000000, is_active: true, expected_version: initial.version };
  assert.equal((await policyRequest(undefined, null)).status, 401);
  assert.equal((await policyRequest(undefined, userToken)).status, 403);
  assert.equal((await policyRequest(settings, userToken)).status, 403);
  assert.equal((await policyRequest({ ...settings, flat_fee: 0.25 })).status, 400);
  assert.equal((await policyRequest({ ...settings, version: 2 })).status, 400);
  const body = orderBody(101, 211, 1);
  const old = (await quoteFor(body)).body;
  const baseline = await checkoutState();
  const changed = await policyRequest(settings);
  assert.equal(changed.status, 200);
  assert.equal(changed.body.version, initial.version + 1);
  assert.equal((await policyRequest(settings)).body.version, changed.body.version);
  assert.equal((await policyRequest({ ...settings, flat_fee: 25000 })).status, 409);
  const key = crypto.randomUUID();
  for (const fingerprint of [undefined, "invalid", old.quote_fingerprint]) {
    const stale = await placeWithQuote(body, fingerprint, key);
    assert.equal(stale.status, 409);
    assert.equal(stale.body.code, "SHIPPING_QUOTE_CHANGED");
    assert.equal(stale.body.quote.shipping_fee, "0.00");
    assert.deepEqual(await checkoutState(), baseline);
  }
  const current = (await quoteFor(body)).body;
  await db.query("UPDATE products SET price = 125001.55 WHERE product_id = 101");
  const changedPrice = await placeWithQuote(body, current.quote_fingerprint, key);
  assert.equal(changedPrice.status, 409);
  assert.equal(changedPrice.body.quote.subtotal, "125001.55");
  assert.deepEqual(await checkoutState(), baseline);
  const order = await placeWithQuote(body, changedPrice.body.quote.quote_fingerprint, key);
  assert.equal(order.status, 200);
  assert.equal(order.body.total_amount, "125001.55");
  const committed = await checkoutState();
  try {
    const disabled = await policyRequest({ ...settings, is_active: false, expected_version: changed.body.version });
    assert.equal(disabled.status, 200);
    assert.equal((await quoteFor(body)).status, 503);
    assert.equal((await placeWithQuote(body, current.quote_fingerprint)).status, 503);
    const replay = await placeWithQuote({}, undefined, key);
    assert.equal(replay.status, 200);
    assert.equal(replay.body.duplicate, true);
    assert.equal(replay.body.total_amount, order.body.total_amount);
    assert.equal(replay.body.shipping_policy_version, order.body.shipping_policy_version);
    await db.query("DELETE FROM shipping_policy WHERE policy_id = 1");
    assert.equal((await quoteFor(body)).status, 503);
    assert.equal((await placeWithQuote(body, current.quote_fingerprint)).status, 503);
    assert.deepEqual(await checkoutState(), committed);
  } finally {
    await db.query("UPDATE products SET price = 125000.55 WHERE product_id = 101");
    await db.query("DELETE FROM shipping_policy WHERE policy_id = 1");
    await db.query("INSERT INTO shipping_policy (policy_id,flat_fee,free_shipping_threshold,is_active,version) VALUES (1,30000,3000000,1,100)");
  }
});

test("admin policy update during Checkout is detected after the inventory lock clears", async () => {
  const body = orderBody(104, 204, 1);
  const quoted = await quoteFor(body);
  assert.equal(quoted.status, 200);
  const quote = quoted.body;
  const baseline = await checkoutState();
  const blocker = await db.getConnection();
  let checkout;
  try {
    await blocker.beginTransaction();
    await blocker.query("UPDATE product_variants SET stock = stock WHERE variant_id=204");
    checkout = placeWithQuote(body, quote.quote_fingerprint);
    const early = await Promise.race([checkout, new Promise((resolve) => setTimeout(resolve, 150))]);
    assert.equal(early, undefined, "Checkout must remain pending while the inventory row is locked");
    const change = await policyRequest({ flat_fee: 35000, free_shipping_threshold: 3000000,
      is_active: true, expected_version: quote.shipping_policy_version });
    assert.equal(change.status, 200);
    await blocker.commit();
  } finally {
    await blocker.rollback();
    blocker.release();
  }
  const stale = await checkout;
  assert.equal(stale.status, 409);
  assert.equal(stale.body.quote.shipping_fee, "35000.00");
  assert.deepEqual(await checkoutState(), baseline);
});

test("concurrent Admin writes do not overwrite the winning policy and an insert failure rolls back Checkout", async () => {
  const current = (await policyRequest()).body;
  const update = { free_shipping_threshold: 2999999, is_active: true, expected_version: current.version };
  const writes = await Promise.all([policyRequest({ ...update, flat_fee: 41000 }), policyRequest({ ...update, flat_fee: 42000 })]);
  assert.deepEqual(writes.map(({ status }) => status).sort(), [200, 409]);
  const winner = writes.find(({ status }) => status === 200).body;
  assert.equal(winner.version, current.version + 1);
  const body = orderBody(104, 204, 1);
  const quote = await quoteFor(body);
  assert.equal(quote.status, 200);
  assert.equal(quote.body.free_shipping_threshold, "2999999.00");
  assert.equal(quote.body.shipping_fee, winner.flat_fee);
  const baseline = await checkoutState();
  await db.query(`CREATE TRIGGER reject_shipping_detail BEFORE INSERT ON order_details FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Fixture rollback'`);
  try {
    const failed = await placeWithQuote(body, quote.body.quote_fingerprint);
    assert.equal(failed.status, 500);
    assert.deepEqual(Object.keys(failed.body), ["message"]);
    assert.doesNotMatch(failed.body.message, /Fixture rollback/);
    assert.deepEqual(await checkoutState(), baseline);
  } finally {
    await db.query("DROP TRIGGER reject_shipping_detail");
  }
});

const voucherPath = "/api/admin/vouchers";
const voucherSettings = (overrides = {}) => ({
  code: "SALE-TEST", discount_type: "fixed", discount_value: 10000, minimum_subtotal: 0,
  maximum_discount: null, starts_at: "2000-01-01T00:00:00Z", ends_at: "2099-01-01T00:00:00Z",
  is_active: true, total_limit: null, per_customer_limit: null, ...overrides,
});
const voucherWrite = (settings, id, token = adminToken) => request(voucherPath + (id ? "/" + id : ""), {
  method: id ? "PUT" : "POST", headers: auth(token), body: JSON.stringify(settings),
});
const voucherOrder = (body, quote, token, key = crypto.randomUUID()) => request("/api/orders", {
  method: "POST", headers: { ...auth(token), "X-Checkout-Token": key }, autoQuote: false,
  body: JSON.stringify({ ...body, quote_fingerprint: quote.quote_fingerprint }),
});

test("voucher policy, whole VND rounding and loss of free shipping", async () => {
  require("../middleware/orderRateLimit").resetOrderRateLimitForTests();
  await db.query("UPDATE shipping_policy SET flat_fee=30000,free_shipping_threshold=3000000,is_active=1");
  await db.query("UPDATE products SET price=3000000 WHERE product_id=104");
  const fixed = voucherSettings();
  assert.equal((await voucherWrite(fixed, null, userToken)).status, 403);
  assert.equal((await voucherWrite(fixed)).status, 201);
  assert.equal((await voucherWrite({ ...fixed, code: " sale-test " })).status, 409);
  assert.equal((await voucherWrite({ ...fixed, code: "ſALE" })).status, 400);
  const token = auth(userToken);
  const body = orderBody(104, 204, 1, { voucher_code: " sale-test ", discount_amount: 100000, total_amount: 1 });
  const guest = await quoteFor(body);
  assert.equal(guest.body.code, "VOUCHER_CUSTOMER_REQUIRED");
  const quote = await quoteFor(body, token);
  assert.equal(quote.status, 200);
  assert.equal(quote.body.voucher_code, "SALE-TEST");
  assert.equal(quote.body.total_amount, "3020000.00");
  assert.equal(quote.body.total_without_voucher, "3000000.00");
  assert.equal(quote.body.loses_free_shipping, true);
  const percent = voucherSettings({ code: "PCT", discount_type: "percentage", discount_value: 17, maximum_discount: 100 });
  const created = (await voucherWrite(percent)).body;
  await db.query("UPDATE products SET price=125.99 WHERE product_id=104");
  const pctBody = { ...body, voucher_code: "PCT" };
  assert.equal((await quoteFor(pctBody, token)).body.discount_amount, "21.00");
  const capped = await voucherWrite({ ...percent, maximum_discount: 10, expected_version: created.version }, created.voucher_id);
  assert.equal(capped.status, 200);
  assert.equal((await quoteFor(pctBody, token)).body.discount_amount, "10.00");
  assert.equal((await quoteFor(body, token)).body.discount_amount, "125.00");
  assert.equal((await voucherWrite({ ...percent, minimum_subtotal: 126, expected_version: capped.body.version }, created.voucher_id)).status, 200);
  assert.equal((await quoteFor(pctBody, token)).body.code, "VOUCHER_UNAVAILABLE");
  assert.equal((await voucherWrite({ ...fixed, code: "FUTURE", starts_at: "2098-01-01T00:00:00Z" })).status, 201);
  assert.equal((await quoteFor({ ...body, voucher_code: "FUTURE" }, token)).status, 422);
  assert.equal((await voucherWrite({ ...fixed, code: "EXPIRED", ends_at: "2001-01-01T00:00:00Z" })).status, 201);
  assert.equal((await quoteFor({ ...body, voucher_code: "EXPIRED" }, token)).status, 422);
});

test("voucher last-use race, policy versions, replay, cancellation and rollback", async () => {
  require("../middleware/orderRateLimit").resetOrderRateLimitForTests();
  // The earlier address fixture deletes user 3. Create another customer for the last-use race.
  await db.query("INSERT INTO users (user_id,full_name,email,password,role_id) VALUES (20,'Voucher fixture','voucher@example.test','unused',2)");
  await db.query("INSERT INTO product_variants (variant_id,product_id,stock) VALUES (212,101,3)");
  const second = jwt.sign({ id: 20, session_version: 0 }, process.env.JWT_SECRET);
  const config = voucherSettings({ code: "LAST-ONE", total_limit: 1, per_customer_limit: 1 });
  const created = await voucherWrite(config);
  assert.equal(created.status, 201);
  const v = created.body;
  const body = orderBody(104, 204, 1, { voucher_code: config.code });
  const otherBody = orderBody(101, 212, 1, { voucher_code: config.code });
  const first = (await quoteFor(body, auth(userToken))).body;
  const update = await voucherWrite({ ...config, discount_value: 20, expected_version: v.version }, v.voucher_id);
  assert.equal(update.status, 200);
  assert.equal((await voucherWrite({ ...config, expected_version: v.version }, v.voucher_id)).status, 409);
  assert.equal((await voucherOrder(body, first, userToken)).status, 409);
  const key = crypto.randomUUID();
  const keys = [key, crypto.randomUUID()];
  const [a, b] = await Promise.all([quoteFor(body, auth(userToken)), quoteFor(otherBody, auth(second))]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  const outcomes = await Promise.all([voucherOrder(body, a.body, userToken, keys[0]), voucherOrder(otherBody, b.body, second, keys[1])]);
  const statuses = outcomes.map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 422]);
  const winner = outcomes[0].status === 200 ? userToken : second;
  const order = outcomes.find((r) => r.status === 200).body;
  const [[{ count }]] = await db.query("SELECT COUNT(*) AS count FROM voucher_redemptions WHERE voucher_id=?", [v.voucher_id]);
  assert.equal(count, 1);
  assert.equal((await quoteFor(body, auth(winner))).status, 422);
  assert.equal((await voucherWrite({ ...config, code: "RENAMED", expected_version: update.body.version }, v.voucher_id)).status, 409);
  const expanded = await voucherWrite({ ...config, discount_value: 20, total_limit: 3, expected_version: update.body.version }, v.voucher_id);
  assert.equal(expanded.status, 200);
  assert.equal((await quoteFor(body, auth(winner))).status, 422);
  assert.equal((await quoteFor(body, auth(winner === userToken ? second : userToken))).status, 200);
  const disabled = await voucherWrite({ ...config, discount_value: 20, is_active: false, expected_version: expanded.body.version }, v.voucher_id);
  assert.equal(disabled.status, 200);
  assert.equal((await voucherOrder(body, a.body, winner, keys[outcomes[0].status === 200 ? 0 : 1])).body.duplicate, true);
  assert.equal((await request("/api/orders/" + order.order_id + "/cancel", { method: "PATCH", headers: auth(winner) })).status, 200);
  assert.equal((await db.query("SELECT COUNT(*) AS count FROM voucher_redemptions WHERE voucher_id=?", [v.voucher_id]))[0][0].count, 1);
  await assert.rejects(db.execute("DELETE FROM orders WHERE order_id=?", [order.order_id]), { errno: 1451 });
  await assert.rejects(db.execute("DELETE FROM vouchers WHERE voucher_id=?", [v.voucher_id]), { errno: 1451 });
  await assert.rejects(db.execute("DELETE FROM users WHERE user_id=(SELECT user_id FROM voucher_redemptions WHERE order_id=?)",
    [order.order_id]), { errno: 1451 });

  const rollback = voucherSettings({code:"ROLLBACK"});
  assert.equal((await voucherWrite(rollback)).status, 201);
  const rollbackBody = { ...body, voucher_code: rollback.code };
  const quote = (await quoteFor(rollbackBody, auth(userToken))).body;
  const state = await checkoutState();
  await db.query("CREATE TRIGGER reject_redemption BEFORE INSERT ON voucher_redemptions FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Fixture'");
  try {
    assert.equal((await voucherOrder(rollbackBody, quote, userToken)).status, 500);
    assert.deepEqual(await checkoutState(), state);
  } finally {
    await db.query("DROP TRIGGER reject_redemption");
  }
});

test("Checkout reads Admin voucher edits made during the inventory wait and rejects expired quotes", async () => {
  require("../middleware/orderRateLimit").resetOrderRateLimitForTests();
  const config = voucherSettings({ code: "EDIT-RACE" });
  const { body: voucher } = await voucherWrite(config);
  const body = orderBody(104, 204, 1, { voucher_code: config.code });
  const quote = await quoteFor(body, auth(userToken));
  assert.equal(quote.status, 200);
  const baseline = await checkoutState();
  const blocker = await db.getConnection();
  let checkout;
  try {
    await blocker.beginTransaction();
    await blocker.query("UPDATE product_variants SET stock=stock WHERE variant_id=204");
    checkout = voucherOrder(body, quote.body, userToken);
    assert.equal(await Promise.race([checkout, new Promise((resolve) => setTimeout(resolve, 120))]), undefined);
    const changed = await voucherWrite({ ...config, discount_value: 12, expected_version: voucher.version }, voucher.voucher_id);
    assert.equal(changed.status, 200);
    await blocker.commit();
  } finally {
    await blocker.rollback();
    blocker.release();
  }
  const stale = await checkout;
  assert.equal(stale.status, 409);
  assert.equal(stale.body.quote.discount_amount, "12.00");
  const expired = await voucherWrite({ ...config, ends_at: "2001-01-01T00:00:00Z",
    expected_version: stale.body.quote.voucher_version }, voucher.voucher_id);
  assert.equal(expired.status, 200);
  const denied = await voucherOrder(body, stale.body.quote, userToken);
  assert.equal(denied.status, 422);
  assert.equal(denied.body.code, "VOUCHER_UNAVAILABLE");
  assert.deepEqual(await checkoutState(), baseline);
});

const adjust = (id, delta, token = adminToken, key = crypto.randomUUID()) => request(`/api/admin/inventory/${id}/adjustments`, {
  method: "POST", headers: { ...auth(token), "X-Inventory-Adjustment-Key": key },
  body: JSON.stringify({ quantity_delta: delta, reason: "Inventory fixture" }),
});
const movementRows = async (id) => (await db.execute(
  "SELECT movement_type, stock_before, stock_after FROM inventory_movements WHERE variant_id=? ORDER BY movement_id", [id],
))[0].map((row) => [row.movement_type, row.stock_before, row.stock_after]);

test("inventory adjustment composes under concurrency with Checkout and rolls back on journal failure", async () => {
  require("../middleware/orderRateLimit").resetOrderRateLimitForTests();
  await db.query("INSERT INTO product_variants(variant_id, product_id, stock) VALUES (215,104,5)");
  await db.query("INSERT INTO users (user_id,full_name,email,password,role_id) VALUES (31,'Second fixture admin','inventory-admin@example.test','unused',1)");
  const secondAdmin = jwt.sign({ id: 31, session_version: 0 }, process.env.JWT_SECRET);
  assert.equal((await adjust(215, 1, userToken)).status, 403);
  assert.equal((await adjust(215, -6)).status, 409);
  assert.equal((await adjust(215, 0)).status, 400);
  const key = crypto.randomUUID();
  const pair = await Promise.all([adjust(215, 2, adminToken, key), adjust(215, 2, adminToken, key)]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 201]);
  const blocker = await db.getConnection();
  let adjustments;
  try {
    await blocker.beginTransaction();
    await blocker.query("SELECT variant_id FROM product_variants WHERE variant_id=215 FOR UPDATE");
    adjustments = Promise.all([adjust(215, 1), adjust(215, 2, secondAdmin)]);
    assert.equal(await Promise.race([adjustments, new Promise((resolve) => setTimeout(resolve, 120))]), undefined);
    await blocker.commit();
  } finally {
    await blocker.rollback();
    blocker.release();
  }
  const distinct = await adjustments;
  assert.ok(distinct.every((r) => r.status === 201));
  const body = orderBody(104, 215, 1);
  const quote = await quoteFor(body, auth(userToken));
  const results = await Promise.all([voucherOrder(body, quote.body, userToken), adjust(215, 3)]);
  assert.deepEqual(results.map((r) => r.status), [200, 201]);
  assert.equal(await stockOf(215), 12);
  const movements = await movementRows(215);
  assert.equal(movements.length, 5);
  for (let index = 1; index < movements.length; index++) assert.equal(movements[index][1], movements[index - 1][2]);
  const baseline = await checkoutState();
  await db.query("CREATE TRIGGER fail_inventory_fixture BEFORE INSERT ON inventory_movements FOR EACH ROW SIGNAL SQLSTATE '45000'");
  try {
    assert.equal((await adjust(215, 1)).status, 500);
    assert.equal((await voucherOrder(body, quote.body, userToken)).status, 500);
    assert.equal((await request(`/api/orders/${results[0].body.order_id}/cancel`, { method: "PATCH", headers: auth(userToken) })).status, 500);
    assert.deepEqual(await checkoutState(), baseline);
  } finally {
    await db.query("DROP TRIGGER fail_inventory_fixture");
  }
});

test("legacy status transitions require reconciliation and preserve reference history", async () => {
  const [legacy] = await db.query(`INSERT INTO orders (user_id,full_name,phone,total_amount,status,shipping_address,payment_method)
    VALUES (2,'Fixture','0900000000',1,'Pending','Fixture address','COD')`);
  await db.execute(`INSERT INTO order_details (order_id,product_id,variant_id,product_name,quantity,price,subtotal)
    VALUES (?,104,NULL,'Fixture',1,1,1),(?,104,215,'Fixture',1,1,1)`, [legacy.insertId, legacy.insertId]);
  await assert.rejects(db.execute(`INSERT INTO order_details (order_id,product_id,variant_id,product_name,quantity,price,subtotal)
    VALUES (?,101,215,'Fixture',1,1,1)`, [legacy.insertId]), { errno: 1452 });
  const state = await checkoutState();
  const movement = async () => (await db.query("SELECT * FROM inventory_movements ORDER BY movement_id"))[0];
  const baselineMovements = await movement();
  const detailUrl = `/api/orders/${legacy.insertId}`;
  const detail = await request(detailUrl, { headers: auth(adminToken) });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.order.requires_variant_reconciliation, true);
  assert.equal(detail.body.items.length, 2);
  assert.deepEqual(detail.body.status_history, []);
  for (const [url, method, token, body] of [
    [`/api/orders/${legacy.insertId}/cancel`, "PATCH", userToken, {}],
    [`/api/orders/${legacy.insertId}/status`, "PUT", adminToken, { status: "Cancelled" }],
    [`/api/orders/${legacy.insertId}/status`, "PUT", adminToken, { status: "Confirmed" }],
  ]) {
    const rejected = await request(url, { method, headers: auth(token), body: JSON.stringify(body) });
    assert.equal(rejected.status, 409);
    assert.equal(rejected.body.code, "ORDER_STOCK_RECONCILIATION_REQUIRED");
    assert.match(rejected.body.message, /đối soát/);
  }
  assert.deepEqual(await checkoutState(), state);
  assert.equal((await db.query("SELECT status FROM orders WHERE order_id=?", [legacy.insertId]))[0][0].status, "Pending");
  for (const [current, next] of [["Confirmed", "Shipping"], ["Shipping", "Completed"]]) {
    await db.execute("UPDATE orders SET status=? WHERE order_id=?", [current, legacy.insertId]);
    const rejected = await request(`${detailUrl}/status`, {
      method: "PUT", headers: auth(adminToken), body: JSON.stringify({ status: next }),
    });
    assert.equal(rejected.status, 409);
    assert.equal(rejected.body.code, "ORDER_STOCK_RECONCILIATION_REQUIRED");
    assert.equal((await request(detailUrl, { headers: auth(adminToken) })).body.order.status, current);
  }
  assert.deepEqual(await checkoutState(), state);
  assert.deepEqual(await movement(), baselineMovements);
  assert.deepEqual((await request(detailUrl, { headers: auth(adminToken) })).body.status_history, []);
  assert.equal((await request("/api/product-variants/215", { method: "DELETE", headers: auth(adminToken) })).status, 409);
});

test("Product Admin records opening stock and metadata edits cannot overwrite stock", async () => {
  const options = { method: "POST", headers: auth(adminToken),
    body: JSON.stringify({ product_id: 104, stock: "4", color: "Opening fixture", size: null, image_url: null }) };
  assert.equal((await request("/api/product-variants", options)).status, 200);
  const [[{ variant_id: id }]] = await db.query("SELECT variant_id FROM product_variants WHERE color='Opening fixture'");
  assert.deepEqual(await movementRows(id), [["opening", 0, 4]]);
  const url = "/api/product-variants/" + id;
  assert.equal((await request(url, { ...options, method: "PUT" })).status, 400);
  assert.equal((await request(url, { method: "PUT", headers: auth(adminToken),
    body: JSON.stringify({ color: "Edited fixture", size: null, image_url: null }) })).status, 200);
  assert.equal(await stockOf(id), 4);
  assert.equal((await request(url, { method: "DELETE", headers: auth(adminToken) })).status, 409);
  const found = await request("/api/admin/inventory?stock=low&search=Edited", { headers: auth(adminToken) });
  assert.equal(found.status, 200);
  assert.equal(found.body.low_stock_threshold, 5);
  assert.equal(found.body.items[0].variant_id, id);
  const history = await request(`/api/admin/inventory/${id}/movements`, { headers: auth(adminToken) });
  assert.equal(history.body.items[0].movement_type, "opening");
  assert.equal((await adjust(id, -4)).status, 201);
  const deletion = await request(url, { method: "DELETE", headers: auth(adminToken) });
  assert.equal(deletion.status, 409);
  assert.match(deletion.body.message, /lịch sử tồn kho/);
});

test("TC-043 revenue counts Completed snapshots for Vietnam date bounds and exports safe CSV", async () => {
  const connection = await db.getConnection();
  try {
    await connection.query("SET time_zone = '+07:00'");
    await connection.query(`INSERT INTO orders
      (full_name,phone,total_amount,status,shipping_address,payment_method,order_date,
       subtotal,discount_amount,shipping_fee,shipping_scope,shipping_policy_version,voucher_code,voucher_version)
      VALUES
      ('Fixture','0900000000',999,'Completed','Fixture','COD','2031-03-31 23:59:59',NULL,NULL,NULL,NULL,NULL,NULL,NULL),
      ('=HYPERLINK("fixture")','0900000000',125.50,'Completed','Fixture','COD','2031-04-01 00:00:00',NULL,NULL,NULL,NULL,NULL,NULL,NULL),
      ('Fixture','0900000000',190.25,'Completed','Fixture','COD','2031-04-30 23:59:59',200.25,40,30,'VN',1,'FIXTURE',1),
      ('Fixture','0900000000',999,'Completed','Fixture','COD','2031-05-01 00:00:00',NULL,NULL,NULL,NULL,NULL,NULL,NULL),
      ('Fixture','0900000000',100,'Cancelled','Fixture','COD','2031-04-07 12:00:00',NULL,NULL,NULL,NULL,NULL,NULL,NULL),
      ('Fixture','0900000000',100,'Pending','Fixture','COD','2031-04-07 12:00:00',NULL,NULL,NULL,NULL,NULL,NULL,NULL),
      ('Fixture','0900000000',100,'Confirmed','Fixture','COD','2031-04-07 12:00:00',NULL,NULL,NULL,NULL,NULL,NULL,NULL),
      ('Fixture','0900000000',100,'Shipping','Fixture','COD','2031-04-07 12:00:00',NULL,NULL,NULL,NULL,NULL,NULL,NULL)`);
    const [[expected]] = await connection.execute(`SELECT COUNT(*) count, SUM(total_amount) revenue FROM orders
      WHERE status IN ('Completed') AND order_date BETWEEN '2031-04-01 00:00:00' AND '2031-04-30 23:59:59'`);
    const route = "/api/dashboard/revenue?from=2031-04-01&to=2031-04-30";
    assert.equal((await request(route)).status, 401);
    assert.equal((await request(route, { headers: auth(userToken) })).status, 403);
    const admin = { headers: auth(adminToken) };
    const report = await request(route + "&group=day", admin);
    assert.equal(report.status, 200);
    assert.deepEqual(report.body.summary, {
      totalOrders: expected.count, revenue: expected.revenue, breakdownOrders: 1,
      subtotal: "200.25", discount: "40.00", shipping: "30.00",
    });
    assert.deepEqual(report.body.rows.map((row) => [row.period, row.revenue]), [["2031-04-01", "125.50"], ["2031-04-30", "190.25"]]);
    assert.equal(report.body.rows[0].subtotal, null);
    const monthly = await request(route, admin);
    assert.equal(monthly.body.rows[0].period, "2031-04");
    const dashboard = await request("/api/dashboard/revenue-by-month", admin);
    assert.equal(dashboard.body.find((row) => row.year === 2031 && row.month === 4).revenue, expected.revenue);
    const empty = await request("/api/dashboard/revenue?from=2031-04-02&to=2031-04-02", admin);
    assert.equal(empty.body.summary.totalOrders, 0);
    assert.deepEqual(empty.body.rows, []);
    for (const query of [
      "from=2031-02-29&to=2031-04-30", "from=2031-04-30&to=2031-04-01", "from=2030-01-01&to=2031-04-01",
      "from=2031-04-01&to=2031-04-30&group=%3Dcmd", "from=2031-04-01&from=2031-04-02&to=2031-04-30",
    ]) assert.equal((await request("/api/dashboard/revenue?" + query, admin)).status, 400);
    const csvPath = route.replace("revenue?", "revenue.csv?") + "&group=day";
    assert.equal((await fetch(baseUrl + csvPath)).status, 401);
    assert.equal((await fetch(baseUrl + csvPath, { headers: auth(userToken) })).status, 403);
    const csv = await fetch(baseUrl + csvPath, admin);
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get("content-type"), /^text\/csv/);
    assert.match(csv.headers.get("content-disposition"), /doanh-thu-2031-04-01-2031-04-30\.csv/);
    assert.deepEqual((await csv.text()).trim().split(/\r?\n/).slice(1), [
      "2031-04-01,1,125.50,0,,,", "2031-04-30,1,190.25,1,200.25,40.00,30.00",
    ]);
    const { revenueCsv } = require("../services/revenueReport");
    assert.equal(revenueCsv({ rows: [{ period: "=SUM(1,2)", revenue: "\t=cmd", subtotal: "@cmd" }] }).split("\r\n")[1], ",,,,,,");
  } finally {
    await connection.query("SET time_zone = DEFAULT");
    connection.release();
  }
});
