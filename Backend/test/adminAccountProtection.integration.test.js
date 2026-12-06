const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const express = require("express");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2");

const port = Number(process.env.LUZZ_ADMIN_TEST_PORT);
const schema = process.env.LUZZ_ADMIN_TEST_SCHEMA;

test("Admin account protection with real routes and isolated MariaDB", { skip: !port, timeout: 20_000 }, async (t) => {
  assert.ok(port > 1024 && port !== 3306 && /^luzz_admin_uat_[a-f0-9]+$/.test(schema));
  const pool = mysql.createPool({ host: "127.0.0.1", port, user: "root", database: schema });
  const db = pool.promise();
  t.after(() => db.end());
  const [[target]] = await db.query("SELECT DATABASE() AS db_name, @@port AS port");
  assert.deepEqual(target, { db_name: schema, port });
  assert.deepEqual((await db.query("SHOW TABLES"))[0], []);

  await db.query("CREATE TABLE roles (role_id INT PRIMARY KEY, role_name VARCHAR(50) NOT NULL) ENGINE=InnoDB");
  await db.query(`CREATE TABLE users (
    user_id INT PRIMARY KEY, role_id INT NOT NULL, email VARCHAR(100) NOT NULL,
    full_name VARCHAR(100) NOT NULL, phone VARCHAR(25), address VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP, session_version INT UNSIGNED NOT NULL DEFAULT 0, is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0,
    FOREIGN KEY (role_id) REFERENCES roles(role_id)
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE orders (
    order_id INT PRIMARY KEY, user_id INT, notes VARCHAR(100),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE recommendation_history (
    history_id CHAR(36) PRIMARY KEY, user_id INT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
  await db.query("INSERT INTO roles VALUES (1, 'Admin'), (2, 'Customer'), (9, 'Auditor')");
  for (let id = 1; id <= 7; id++) {
    await db.execute("INSERT INTO users (user_id, role_id, email, full_name) VALUES (?, ?, ?, ?)",
      [id, id === 1 ? 1 : 2, `fixture-${id}@example.invalid`, `Fixture ${id}`]);
  }
  await db.query("INSERT INTO orders VALUES (71, 4, 'Keep this order')");
  await db.execute("INSERT INTO recommendation_history VALUES (?, 5)", [randomUUID()]);

  const dbPath = require.resolve("../config/db");
  const previousSecret = process.env.JWT_SECRET;
  const jwtSecret = randomUUID();
  process.env.JWT_SECRET = jwtSecret;
  require.cache[dbPath] = { exports: pool };
  t.after(() => {
    delete require.cache[dbPath];
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const app = express();
  app.use(express.json());
  app.use("/users", require("../routes/userRoutes"));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/users`;
  // Claims deliberately keep the role from token issuance; the route reloads the current database role.
  const token = (id, role_id = 1) => jwt.sign({ id, role_id, session_version: 0 }, jwtSecret);
  async function call(method, path, auth, body) {
    const response = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...(auth && { Authorization: `Bearer ${auth}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }
  const user = async (id) => (await db.execute("SELECT * FROM users WHERE user_id = ?", [id]))[0][0];
  const admins = async () => (await db.query("SELECT user_id FROM users WHERE role_id = 1 ORDER BY user_id"))[0].map(({ user_id }) => user_id);
  const admin = token(1);
  const customer = token(2, 2);

  await t.test("authentication, current rights and the only Admin", async () => {
    for (const [method, path, body] of [["GET", ""], ["GET", "/roles"], ["DELETE", "/3"], ["PUT", "/3/role", { role_id: 1 }]]) {
      assert.equal((await call(method, path, null, body)).status, 401);
      assert.equal((await call(method, path, customer, body)).status, 403);
      assert.equal((await call(method, path, token(2), body)).status, 403);
    }
    assert.equal((await call("PUT", "/3", customer, { full_name: "Rejected" })).status, 403);
    assert.equal((await call("DELETE", "/1", admin, { actor_id: 2 })).status, 409);
    assert.equal((await call("PUT", "/1/role", admin, { role_id: 2, actor_id: 2 })).status, 409);
    assert.equal((await call("PUT", "/1/role", admin, { role_id: 1 })).status, 200);
    assert.deepEqual(await admins(), [1]);
  });

  await t.test("role validation and existing profile operations", async () => {
    for (const body of [{}, { role_id: 999 }, { role_id: true }, { role_id: null }]) {
      const rejected = await call("PUT", "/2/role", admin, body);
      assert.equal(rejected.status, 400);
      assert.equal(rejected.data.field, "role_id");
    }
    assert.equal((await user(2)).role_id, 2);
    assert.equal((await call("PUT", "/2", customer, { full_name: "Self profile", phone: "", address: "", role_id: 1 })).status, 200);
    assert.equal((await user(2)).role_id, 2);
    assert.equal((await call("PUT", "/2", admin, { full_name: "Admin profile", phone: "", address: "" })).status, 200);
    assert.equal((await user(2)).full_name, "Admin profile");
    assert.equal((await user(2)).role_id, 2);
    const profile = await user(2);
    assert.equal((await call("PUT", "/2", admin, { full_name: null, phone: "unused", address: "" })).status, 500);
    assert.deepEqual(await user(2), profile);
    assert.equal((await call("PUT", "/2/role", admin, { role_id: "9" })).status, 200);
    assert.equal((await user(2)).role_id, 9);
    assert.equal((await call("PUT", "/2/role", admin, { role_id: 2 })).status, 200);
  });

  await t.test("deletion preserves orders and recommendation history", async () => {
    const [orders] = await db.query("SELECT * FROM orders");
    const [history] = await db.query("SELECT * FROM recommendation_history");
    for (const id of [4, 5]) {
      assert.equal((await call("DELETE", `/${id}`, admin)).status, 409);
      assert.ok(await user(id));
    }
    assert.deepEqual((await db.query("SELECT * FROM orders"))[0], orders);
    assert.deepEqual((await db.query("SELECT * FROM recommendation_history"))[0], history);
    assert.equal((await call("DELETE", "/6", admin)).status, 200);
    assert.equal(await user(6), undefined);
  });

  await t.test("two in-flight Admin mutations serialize and recheck the actor under lock", async () => {
    assert.equal((await call("PUT", "/7/role", admin, { role_id: 1 })).status, 200);
    const otherAdmin = token(7);
    const gate = await db.getConnection();
    let requests;
    try {
      await gate.beginTransaction();
      await gate.query("SELECT role_id FROM roles WHERE role_id = 1 FOR UPDATE");
      requests = Promise.all([
        call("DELETE", "/7", admin),
        call("PUT", "/1/role", otherAdmin, { role_id: 2 }),
      ]);
      let waiting = 0;
      for (let i = 0; i < 100 && waiting < 2; i++) {
        const [[row]] = await gate.execute(
          "SELECT COUNT(*) AS waiting FROM information_schema.PROCESSLIST WHERE DB = ? AND INFO LIKE 'SELECT role_id FROM roles WHERE role_id =%FOR UPDATE'",
          [schema],
        );
        waiting = Number(row.waiting);
        if (waiting < 2) await delay(30);
      }
      assert.equal(waiting, 2, "both authenticated requests reached the transaction gate");
    } finally {
      await gate.rollback();
      gate.release();
    }
    const outcomes = await requests;
    assert.deepEqual(outcomes.map(({ status }) => status).sort(), [200, 403]);
    const [survivor] = await admins();
    assert.equal((await admins()).length, 1);
    assert.equal((await call("GET", "", survivor === 1 ? otherAdmin : admin)).status, survivor === 1 ? 401 : 403);
    const remaining = token(survivor);
    assert.equal((await call("DELETE", `/${survivor}`, remaining)).status, 409);
    assert.equal((await call("PUT", `/${survivor}/role`, remaining, { role_id: 2 })).status, 409);
    assert.deepEqual(await admins(), [survivor]);
  });
});
