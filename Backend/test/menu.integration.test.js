const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const mysql = require("mysql2/promise");
const jwt = require("jsonwebtoken");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const sourceDatabase = process.env.DB_NAME;
const testDatabase = `luzzshop_menu_it_${process.pid}_${Date.now()}`;

if (sourceDatabase !== "luzzshop") throw new Error("Expected read-only source database luzzshop");
if (!/^luzzshop_menu_it_\d+_\d+$/.test(testDatabase)) throw new Error("Unsafe test database name");

let adminConnection;
let db;
let server;
let baseUrl;
let adminToken;
let userToken;
let baselineMenus;
let existingFinderMenu;

const request = async (url, options = {}) => {
  const response = await fetch(`${baseUrl}${url}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const auth = (token) => ({ Authorization: `Bearer ${token}` });

before(async () => {
  adminConnection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });

  await adminConnection.query(`CREATE DATABASE \`${testDatabase}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  for (const table of ["roles", "users", "menus"]) {
    await adminConnection.query(`CREATE TABLE \`${testDatabase}\`.\`${table}\` LIKE \`${sourceDatabase}\`.\`${table}\``);
    await adminConnection.query(`INSERT INTO \`${testDatabase}\`.\`${table}\` SELECT * FROM \`${sourceDatabase}\`.\`${table}\``);
  }

  const [versionColumn] = await adminConnection.query("SHOW COLUMNS FROM users FROM " + testDatabase + " LIKE 'session_version'");
  if (!versionColumn.length) await adminConnection.query("ALTER TABLE " + testDatabase + ".users ADD session_version INT UNSIGNED NOT NULL DEFAULT 0");
  const [lockColumn] = await adminConnection.query("SHOW COLUMNS FROM users FROM " + testDatabase + " LIKE 'is_locked'");
  if (!lockColumn.length) await adminConnection.query("ALTER TABLE " + testDatabase + ".users ADD is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0");
  process.env.DB_NAME = testDatabase;
  process.env.JWT_SECRET = "menu-integration-test-secret-not-for-production";
  db = require("../config/db").promise();

  const [adminRows] = await db.query("SELECT user_id, session_version FROM users WHERE role_id = 1 ORDER BY user_id LIMIT 1");
  const [userRows] = await db.query("SELECT user_id, session_version FROM users WHERE role_id <> 1 ORDER BY user_id LIMIT 1");
  assert.ok(adminRows.length, "Clone must contain an admin account");
  assert.ok(userRows.length, "Clone must contain a non-admin account");
  adminToken = jwt.sign({ id: adminRows[0].user_id, session_version: adminRows[0].session_version }, process.env.JWT_SECRET, { expiresIn: "1h" });
  userToken = jwt.sign({ id: userRows[0].user_id, session_version: userRows[0].session_version }, process.env.JWT_SECRET, { expiresIn: "1h" });

  [baselineMenus] = await db.query("SELECT menu_id, menu_name, slug, ordering, status FROM menus ORDER BY menu_id");
  assert.ok(baselineMenus.length >= 6, "Expected the production menu baseline");
  existingFinderMenu = baselineMenus.find((menu) => menu.slug.toLowerCase().replace(/\/+$/, "") === "/paddle-finder");
  if (existingFinderMenu) {
    await db.query("DELETE FROM menus WHERE menu_id = ?", [existingFinderMenu.menu_id]);
  }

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
    if (!/^luzzshop_menu_it_\d+_\d+$/.test(testDatabase)) throw new Error("Refusing unsafe clone cleanup");
    await adminConnection.query(`DROP DATABASE \`${testDatabase}\``);
    await adminConnection.end();
  }
});

test("menu mutations require authentication and Admin role", async () => {
  const payload = { menu_name: "Tư vấn chọn vợt", slug: "/paddle-finder", ordering: 7, status: 1 };
  const unauthenticated = await request("/api/menus", { method: "POST", body: JSON.stringify(payload) });
  assert.equal(unauthenticated.status, 401);
  const forbidden = await request("/api/menus", {
    method: "POST",
    headers: auth(userToken),
    body: JSON.stringify(payload),
  });
  assert.equal(forbidden.status, 403);
});

test("Admin can create, rename, reorder, hide, show and delete Finder menu without duplicates", async () => {
  const create = await request("/api/menus", {
    method: "POST",
    headers: auth(adminToken),
    body: JSON.stringify({ menu_name: "Tư vấn chọn vợt", slug: "/paddle-finder", ordering: 7, status: 1 }),
  });
  assert.equal(create.status, 201);

  const duplicate = await request("/api/menus", {
    method: "POST",
    headers: auth(adminToken),
    body: JSON.stringify({ menu_name: "Trùng", slug: "/PADDLE-FINDER/", ordering: 8, status: 1 }),
  });
  assert.equal(duplicate.status, 409);

  let active = await request("/api/menus/active");
  assert.equal(active.status, 200);
  assert.equal(active.body.filter((menu) => menu.slug === "/paddle-finder").length, 1);
  const finderId = active.body.find((menu) => menu.slug === "/paddle-finder").menu_id;

  const hide = await request(`/api/menus/${finderId}`, {
    method: "PUT",
    headers: auth(adminToken),
    body: JSON.stringify({ menu_name: "Tìm vợt phù hợp", slug: "/paddle-finder", ordering: 6, status: 0 }),
  });
  assert.equal(hide.status, 200);
  active = await request("/api/menus/active");
  assert.equal(active.body.some((menu) => menu.menu_id === finderId), false);

  const show = await request(`/api/menus/${finderId}`, {
    method: "PUT",
    headers: auth(adminToken),
    body: JSON.stringify({ menu_name: "Tìm vợt phù hợp", slug: "/paddle-finder", ordering: 7, status: 1 }),
  });
  assert.equal(show.status, 200);
  active = await request("/api/menus/active");
  const restored = active.body.filter((menu) => menu.menu_id === finderId);
  assert.equal(restored.length, 1);
  assert.equal(restored[0].menu_name, "Tìm vợt phù hợp");
  assert.equal(Number(restored[0].ordering), 7);

  const remove = await request(`/api/menus/${finderId}`, { method: "DELETE", headers: auth(adminToken) });
  assert.equal(remove.status, 200);
  if (existingFinderMenu) {
    await db.query(
      "INSERT INTO menus (menu_id, menu_name, slug, ordering, status) VALUES (?, ?, ?, ?, ?)",
      [existingFinderMenu.menu_id, existingFinderMenu.menu_name, existingFinderMenu.slug,
        existingFinderMenu.ordering, existingFinderMenu.status],
    );
  }
  const [afterMenus] = await db.query("SELECT menu_id, menu_name, slug, ordering, status FROM menus ORDER BY menu_id");
  assert.deepEqual(afterMenus, baselineMenus);
});

test("menu API validates payloads without leaking database details", async () => {
  const invalid = await request("/api/menus", {
    method: "POST",
    headers: auth(adminToken),
    body: JSON.stringify({ menu_name: "Invalid", slug: "paddle-finder", ordering: -1, status: 2 }),
  });
  assert.equal(invalid.status, 400);
  assert.equal(Object.hasOwn(invalid.body, "error"), false);
});
