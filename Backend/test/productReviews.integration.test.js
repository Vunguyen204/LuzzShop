const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2");

const port = Number(process.env.LUZZ_REVIEWS_TEST_PORT);
const database = process.env.LUZZ_REVIEWS_TEST_SCHEMA;

test("reviews migration and API enforce purchase, ownership, uniqueness and visibility", {
  skip: !port || !database ? "Requires a dedicated MariaDB fixture" : false,
}, async (t) => {
  assert.ok(port > 1024 && port !== 3306);
  assert.match(database, /^luzz_reviews_uat_[a-f0-9]{32}$/);
  const pool = mysql.createPool({ host: "127.0.0.1", port, user: "root", database });
  const db = pool.promise();
  t.after(() => db.end());

  for (const sql of [
    "CREATE TABLE users (user_id INT PRIMARY KEY, email VARCHAR(80), role_id INT, full_name VARCHAR(80) DEFAULT 'Fixture buyer', session_version INT UNSIGNED NOT NULL DEFAULT 0, is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0) ENGINE=InnoDB",
    "CREATE TABLE products (product_id INT PRIMARY KEY, status TINYINT, product_name VARCHAR(80) DEFAULT 'Fixture product') ENGINE=InnoDB",
    "CREATE TABLE orders (order_id INT PRIMARY KEY, user_id INT NULL REFERENCES users(user_id), status VARCHAR(20)) ENGINE=InnoDB",
    "CREATE TABLE order_details (order_id INT REFERENCES orders(order_id), product_id INT REFERENCES products(product_id)) ENGINE=InnoDB",
    "INSERT INTO users (user_id,email,role_id) VALUES (1, 'admin@example.test', 1), (2, 'buyer@example.test', 2), (3, 'other@example.test', 2), (4, 'later@example.test', 2), (5, 'none@example.test', 2)",
    "INSERT INTO products (product_id,status) VALUES (11,1), (12,1), (13,0), (14,1)",
    "INSERT INTO orders VALUES (1,2,'Completed'), (2,3,'Completed'), (3,4,'Shipping'), (4,NULL,'Completed'), (5,2,'Completed')",
    "INSERT INTO order_details VALUES (1,11), (1,13), (2,12), (3,11), (4,11), (5,11)",
  ]) await db.query(sql);

  const snapshot = () => Promise.all(["users", "products", "orders", "order_details"].map(async (table) => [
    (await db.query(`SHOW CREATE TABLE ${table}`))[0],
    (await db.query(`SELECT * FROM ${table} ORDER BY 1, 2`))[0],
  ]));
  const before = await snapshot();
  const migrate = async (direction) => db.query(await readFile(
    path.join(__dirname, "..", "..", "Database", "migrations", `009_create_product_reviews.${direction}.sql`), "utf8",
  ));
  await migrate("up");
  assert.deepEqual(await snapshot(), before);
  const [[{ ddl }]] = await db.query("SELECT COUNT(*) AS ddl FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_reviews'");
  assert.equal(ddl, 1);

  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: pool };
  t.after(() => { delete require.cache[dbPath]; });
  const secret = randomUUID();
  const previous = process.env.JWT_SECRET;
  process.env.JWT_SECRET = secret;
  t.after(() => {
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  });
  const { productReviews, adminProductReviews } = require("../routes/productReviewRoutes");
  const app = express();
  app.use(express.json());
  app.use("/api/products", productReviews);
  app.use("/api/admin/product-reviews", adminProductReviews);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api`;

  async function call(url, { user, method = "GET", body } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (user) headers.Authorization = `Bearer ${jwt.sign({ id: user, session_version: 0 }, secret)}`;
    const response = await fetch(base + url, { method, headers, body: JSON.stringify(body) });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }
  const url = "/products/11/reviews";
  const own = url + "/me";
  const admin = "/admin/product-reviews";
  const body = { rating: 5, comment: " Sản phẩm tốt " };
  const post = (user, payload = body, target = own) => call(target, { user, method: "POST", body: payload });

  assert.deepEqual((await call(url)).data, { page: 1, limit: 20, total_reviews: 0, average_rating: null, items: [] });
  assert.equal((await call("/products/13/reviews")).status, 404);
  assert.equal((await call(url + "?limit=51")).status, 400);
  assert.equal((await post()).status, 401);
  for (const user of [1, 3, 4, 5]) assert.equal((await post(user)).status, 403);
  assert.equal((await post(2, body, "/products/13/reviews/me")).status, 404);
  assert.deepEqual((await call(own, { user: 2 })).data, { can_review: true, review: null });
  assert.deepEqual((await call(own, { user: 3 })).data, { can_review: false, review: null });

  for (const invalid of [
    { rating: "5", comment: "test" }, { rating: 0, comment: "test" }, { rating: 6, comment: "test" },
    { rating: 1.5, comment: "test" }, { rating: 3, comment: "   " }, { rating: 3, comment: 9 },
    { rating: 3, comment: "🙂".repeat(1001) }, { ...body, user_id: 3 },
  ]) assert.equal((await post(2, invalid)).status, 400);

  const concurrent = await Promise.all([post(2), post(2)]);
  assert.deepEqual(concurrent.map((result) => result.status).sort(), [201, 409]);
  const id = concurrent.find((result) => result.status === 201).data.review_id;
  const visibility = admin + `/${id}/visibility`;
  const edit = (user, payload) => call(own, { user, method: "PATCH", body: payload });
  const hide = (user, payload) => call(visibility, { user, method: "PATCH", body: payload });
  assert.equal((await edit(3, body)).status, 403);
  assert.equal((await edit(1, body)).status, 403);
  assert.equal((await hide(2, { is_visible: false })).status, 403);
  assert.equal((await hide(1, { is_visible: false, comment: "override" })).status, 400);
  assert.equal((await call(admin)).status, 401);
  assert.equal((await call(admin, { user: 2 })).status, 403);
  const [adminRow] = (await call(admin, { user: 1 })).data.items;
  assert.equal(adminRow.review_id, id);
  assert.equal(adminRow.product_name, "Fixture product");
  assert.equal(adminRow.reviewer_name, "Fixture buyer");
  assert.equal(adminRow.email, undefined);
  assert.equal((await hide(1, { is_visible: false })).status, 204);
  const longComment = "🙂".repeat(999) + "<";
  assert.equal((await edit(2, { rating: 4, comment: longComment })).status, 204);
  assert.equal((await call(own, { user: 2 })).data.review.is_visible, 0);
  assert.deepEqual((await call(url)).data, { page: 1, limit: 20, total_reviews: 0, average_rating: null, items: [] });
  assert.equal((await hide(1, { is_visible: true })).status, 204);
  assert.equal((await hide(1, { is_visible: true })).status, 204);
  assert.equal((await edit(2, { rating: 4, comment: longComment })).status, 204);

  // A different eligible buyer without a review must not edit the first buyer's row.
  await db.query("INSERT INTO order_details VALUES (2,11)");
  assert.equal((await edit(3, body)).status, 404);
  assert.equal((await post(3, { rating: 1, comment: "Fixture" })).status, 201);
  const publicPage = await call(url + "?page=2&limit=1");
  assert.equal(publicPage.data.total_reviews, 2);
  assert.equal(publicPage.data.average_rating, 2.5);
  assert.equal(publicPage.data.items.length, 1);
  assert.deepEqual(Object.keys(publicPage.data.items[0]).sort(), ["comment", "created_at", "rating", "review_id", "updated_at"]);
  assert.equal(publicPage.data.items[0].comment, longComment);
  assert.equal((await call(url + "?page=3&limit=1")).data.total_reviews, 2);

  assert.equal((await hide(1, { is_visible: false })).status, 204);
  assert.equal((await call(url)).data.average_rating, 1);
  await db.query("INSERT INTO product_reviews (product_id, user_id, rating, comment) VALUES (14,5,4,'Fixture'), (14,4,4,'Fixture')");
  await assert.rejects(db.query("INSERT INTO product_reviews (product_id, user_id, rating, comment) VALUES (14,3,0,'Fixture')"),
    /chk_product_reviews_rating/);
  await assert.rejects(db.query("DELETE FROM users WHERE user_id = 2"), { code: "ER_ROW_IS_REFERENCED_2" });
  await assert.rejects(db.query("DELETE FROM products WHERE product_id = 11"), { code: "ER_ROW_IS_REFERENCED_2" });
  assert.equal((await call(own, { user: 2 })).data.review.review_id, id);
  await db.query("DELETE FROM users WHERE user_id = 5");
  assert.equal((await call("/products/14/reviews")).data.total_reviews, 1);
  await db.query("DELETE FROM products WHERE product_id = 14");
  const [[{ remaining }]] = await db.query("SELECT COUNT(*) AS remaining FROM product_reviews WHERE product_id = 14");
  assert.equal(remaining, 0);
  const afterOperations = await snapshot();
  await migrate("down");
  assert.deepEqual(await snapshot(), afterOperations);
  assert.deepEqual(await call(url), { status: 500, data: { code: "REVIEWS_UNAVAILABLE", message: "Không thể xử lý đánh giá lúc này." } });
});
