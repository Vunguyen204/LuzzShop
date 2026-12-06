const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2");

const port = Number(process.env.LUZZ_DETAIL_TEST_PORT);
const database = process.env.LUZZ_DETAIL_TEST_SCHEMA;

test("product detail separates public sale availability from Admin inventory", {
  skip: !port || !database ? "Requires a dedicated MariaDB fixture" : false,
}, async (t) => {
  assert.ok(port > 1024 && port !== 3306);
  assert.match(database, /^luzz_detail_uat_[a-f0-9]{32}$/);
  const pool = mysql.createPool({ host: "127.0.0.1", port, user: "root", database });
  const db = pool.promise();
  t.after(() => db.end());
  for (const sql of [
    "CREATE TABLE categories (category_id INT PRIMARY KEY, category_name VARCHAR(80), slug VARCHAR(80))",
    "CREATE TABLE brands (brand_id INT PRIMARY KEY, brand_name VARCHAR(80), slug VARCHAR(80))",
    "CREATE TABLE users (user_id INT PRIMARY KEY, email VARCHAR(80), role_id INT, session_version INT UNSIGNED NOT NULL DEFAULT 0, is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0)",
    "CREATE TABLE products (product_id INT PRIMARY KEY, category_id INT, brand_id INT, product_name VARCHAR(80), slug VARCHAR(80), sku VARCHAR(80), description TEXT, price DECIMAL(12,2), old_price DECIMAL(12,2), image_url VARCHAR(255), status TINYINT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)",
    "CREATE TABLE product_variants (variant_id INT PRIMARY KEY, product_id INT, color VARCHAR(40), size VARCHAR(40), stock INT, image_url VARCHAR(255), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, status TINYINT)",
    "INSERT INTO users (user_id,email,role_id) VALUES (1, 'admin@example.test', 1)",
    "INSERT INTO products (product_id, product_name, slug, status) VALUES (1, 'Mixed', 'mixed', 1), (2, 'Inactive variants', 'inactive-variants', 1), (3, 'Hidden', 'hidden', 0)",
    "INSERT INTO product_variants (variant_id, product_id, color, stock, status) VALUES (10, 1, 'Blue', 4, 1), (11, 1, 'Green', 9, 0), (12, 1, 'White', 0, 1), (20, 2, 'Black', 7, 0), (30, 3, 'Blue', 2, 1)",
  ]) await db.query(sql);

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
  const app = express();
  app.use("/api/products", require("../routes/productRoutes"));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function detail(path, ids, stock, headers) {
    const response = await fetch(`${base}/products/${path}`, { headers });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(Number(data.total_stock), stock);
    assert.deepEqual(data.variants.map((row) => row.variant_id), ids);
  }
  await detail("1", [10, 12], 4);
  await detail("slug/mixed", [10, 12], 4);
  await detail("2", [], 0);
  await detail("slug/inactive-variants", [], 0);
  assert.equal((await fetch(`${base}/products/slug/hidden`)).status, 404);
  assert.equal((await fetch(`${base}/products/3`)).status, 404);
  assert.equal((await fetch(`${base}/products/admin/1`)).status, 401);
  const headers = { Authorization: `Bearer ${jwt.sign({ id: 1, session_version: 0 }, secret)}` };
  await detail("admin/1", [10, 11, 12], 13, headers);
  await db.query("UPDATE product_variants SET status = 0 WHERE variant_id = 10");
  await detail("1", [12], 0);

  await t.test("related items prioritize brand and return only distinct, in-stock category matches", async () => {
    await db.query(`
      INSERT INTO products (product_id, category_id, brand_id, product_name, slug, status, created_at) VALUES
        (100, 1, 1, 'Current', 'current', 1, '2025-01-01'),
        (101, 1, 1, 'Same brand older', 'same-older', 1, '2025-01-01'),
        (102, 1, 1, 'Same brand newer', 'same-newer', 1, '2025-02-01'),
        (103, 1, 2, 'Other brand', 'other', 1, '2025-03-01'),
        (104, 1, 2, 'Tied date', 'tied', 1, '2025-03-01'),
        (105, 1, 2, 'Beyond limit', 'beyond-limit', 1, '2025-02-01'),
        (106, 1, 1, 'Only inactive stock', 'inactive-stock', 1, '2025-04-01'),
        (107, 1, 1, 'Hidden', 'hidden-item', 0, '2025-04-01'),
        (108, 2, 1, 'Different category', 'different-category', 1, '2025-04-01'),
        (109, 2, NULL, 'Small category', 'small-category', 1, '2025-04-01'),
        (110, 3, 1, 'No match', 'no-match', 1, '2025-04-01')
    `);
    await db.query(`
      INSERT INTO product_variants (variant_id, product_id, stock, status) VALUES
        (100, 100, 5, 1), (101, 101, 2, 1), (102, 102, 3, 1), (112, 102, 2, 1),
        (122, 102, 20, 0), (103, 103, 1, 1), (104, 104, 1, 1), (105, 105, 1, 1),
        (106, 106, 9, 0), (116, 106, 0, 1), (107, 107, 9, 1), (108, 108, 5, 1)
    `);
    const related = async (id) => {
      const response = await fetch(`${base}/products/${id}/related`);
      assert.equal(response.status, 200);
      return response.json();
    };
    const items = await related(100);
    assert.deepEqual(items.map((item) => item.product_id), [102, 101, 104, 103]);
    assert.equal(Number(items[0].total_stock), 5);
    assert.deepEqual(await related(100), items);
    assert.deepEqual((await related(109)).map((item) => item.product_id), [108]);
    assert.deepEqual(await related(110), []);
    assert.deepEqual(await related(107), []);
    assert.equal((await fetch(`${base}/products/invalid/related`)).status, 400);
  });
});
