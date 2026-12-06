const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");
const { randomUUID } = require("node:crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2");

const port = Number(process.env.LUZZ_TAXONOMY_TEST_PORT);
const schema = process.env.LUZZ_TAXONOMY_TEST_SCHEMA;

test("Category and brand mutations preserve data through the real API and isolated MariaDB", { skip: !port }, async (t) => {
  assert.ok(port > 1024 && port !== 3306 && /^luzz_taxonomy_uat_[a-f0-9]+$/.test(schema));
  const pool = mysql.createPool({ host: "127.0.0.1", port, user: "root", database: schema });
  const db = pool.promise();
  t.after(() => db.end());
  const [[target]] = await db.query("SELECT DATABASE() AS db_name, @@port AS port");
  assert.deepEqual(target, { db_name: schema, port });
  assert.deepEqual((await db.query("SHOW TABLES"))[0], []);

  await db.query(`CREATE TABLE categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY, category_name VARCHAR(100) NOT NULL,
    slug VARCHAR(100), ordering INT, status TINYINT, parent_id INT, description TEXT,
    FOREIGN KEY (parent_id) REFERENCES categories(category_id)
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE brands (
    brand_id INT AUTO_INCREMENT PRIMARY KEY, brand_name VARCHAR(100) NOT NULL,
    slug VARCHAR(45), logo_url VARCHAR(255), status TINYINT
  ) ENGINE=InnoDB`);
  await db.query("CREATE TABLE users (user_id INT PRIMARY KEY, email VARCHAR(100), role_id INT, session_version INT UNSIGNED NOT NULL DEFAULT 0, is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0)");
  await db.query("INSERT INTO users (user_id,email,role_id) VALUES (1, 'fixture@example.invalid', 1)");

  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: pool };
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = randomUUID();
  t.after(() => {
    delete require.cache[dbPath];
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const app = express();
  app.use(express.json());
  app.use("/categories", require("../routes/categoryRoutes"));
  app.use("/brands", require("../routes/brandRoutes"));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  const token = jwt.sign({ id: 1, session_version: 0 }, process.env.JWT_SECRET);
  async function call(method, path, body) {
    const response = await fetch(base + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }
  const category = (slug, extra = {}) => ({ category_name: slug, slug, ordering: 1, status: 1, ...extra });
  const readCategory = async (slug) => (await call("GET", `/categories/${slug}`)).data;
  const brand = (slug, extra = {}) => ({ brand_name: slug, slug, status: 1, ...extra });
  const readBrand = async (slug) => (await call("GET", "/brands")).data.find((row) => row.slug === slug);

  assert.equal((await call("POST", "/categories", category("root-a"))).status, 200);
  assert.equal((await call("POST", "/categories", category("root-b"))).status, 200);
  const a = await readCategory("root-a");
  const b = await readCategory("root-b");
  assert.equal((await call("POST", "/categories", category("child", { parent_id: String(a.category_id), description: "Mô tả đầu" }))).status, 200);
  const child = await readCategory("child");
  assert.equal(child.parent_id, a.category_id);
  assert.equal(child.description, "Mô tả đầu");
  const path = `/categories/${child.category_id}`;
  assert.equal((await call("PUT", path, category("child", { parent_id: b.category_id, description: "Đã sửa", ordering: 8, status: 0 }))).status, 200);
  const changed = await readCategory("child");
  assert.deepEqual([changed.parent_id, changed.description, changed.ordering, changed.status], [b.category_id, "Đã sửa", 8, 0]);
  assert.equal((await call("PUT", path, category("child"))).status, 200);
  assert.deepEqual([(await readCategory("child")).parent_id, (await readCategory("child")).description], [b.category_id, "Đã sửa"]);

  for (const parent_id of [999_999, child.category_id, "abc", true]) {
    const rejected = await call("PUT", path, category("child", { parent_id, description: "Không được ghi" }));
    assert.equal(rejected.status, 400);
    assert.equal(rejected.data.field, "parent_id");
  }
  assert.equal((await call("POST", "/categories", category("invalid", { parent_id: 999_999 }))).status, 400);
  assert.equal((await call("PUT", `/categories/${b.category_id}`, category("root-b", { parent_id: child.category_id }))).status, 400);
  assert.equal((await call("PUT", path, category("child", { category_name: null, parent_id: "", description: "Không được ghi" }))).status, 500);
  assert.deepEqual([(await readCategory("child")).parent_id, (await readCategory("child")).description], [b.category_id, "Đã sửa"]);
  assert.equal((await call("PUT", path, category("child", { parent_id: "", description: null }))).status, 200);
  assert.deepEqual([(await readCategory("child")).parent_id, (await readCategory("child")).description], [null, null]);

  const moves = await Promise.all([
    call("PUT", `/categories/${a.category_id}`, category("root-a", { parent_id: b.category_id })),
    call("PUT", `/categories/${b.category_id}`, category("root-b", { parent_id: a.category_id })),
  ]);
  assert.deepEqual(moves.map(({ status }) => status).sort(), [200, 400]);
  assert.equal((await call("DELETE", path)).status, 200);
  assert.equal((await call("GET", "/categories/child")).status, 404);

  assert.equal((await call("POST", "/brands", brand("Wikia", { logo_url: "/images/wikia.png" }))).status, 200);
  const withLogo = await readBrand("Wikia");
  const brandPath = `/brands/${withLogo.brand_id}`;
  assert.equal((await call("PUT", brandPath, brand("Wikia", { brand_name: "Wika", status: 0 }))).status, 200);
  const renamed = await readBrand("Wikia");
  assert.deepEqual([renamed.brand_name, renamed.slug, renamed.logo_url, renamed.status], ["Wika", "Wikia", "/images/wikia.png", 0]);
  assert.equal((await call("PUT", brandPath, brand("Wikia", { brand_name: null, logo_url: null }))).status, 500);
  assert.deepEqual(await readBrand("Wikia"), renamed);
  assert.equal((await call("PUT", brandPath, brand("Wikia", { logo_url: null }))).status, 200);
  assert.equal((await readBrand("Wikia")).logo_url, null);

  assert.equal((await call("POST", "/brands", brand("no-logo"))).status, 200);
  const withoutLogo = await readBrand("no-logo");
  assert.equal((await call("PUT", `/brands/${withoutLogo.brand_id}`, brand("no-logo", { status: 0 }))).status, 200);
  assert.equal((await readBrand("no-logo")).logo_url, null);
  assert.equal((await call("DELETE", `/brands/${withoutLogo.brand_id}`)).status, 200);
  assert.equal(await readBrand("no-logo"), undefined);
});
