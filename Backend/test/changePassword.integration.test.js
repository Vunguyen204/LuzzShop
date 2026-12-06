const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { test } = require("node:test");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2");

const port = Number(process.env.LUZZ_PASSWORD_TEST_PORT);
const database = process.env.LUZZ_PASSWORD_TEST_SCHEMA;

test("password and session version change atomically with real HTTP and MariaDB", {
  skip: !port || !database ? "Requires an isolated MariaDB fixture" : false,
}, async (t) => {
  assert.ok(port > 1024 && port !== 3306);
  assert.match(database, /^luzz_password_uat_[a-f0-9]{32}$/);
  const pool = mysql.createPool({ host: "127.0.0.1", port, user: "root", database });
  const db = pool.promise();
  t.after(() => db.end());
  await db.query(`CREATE TABLE users (
    user_id INT PRIMARY KEY, full_name VARCHAR(80), email VARCHAR(80), password VARCHAR(255),
    phone VARCHAR(20), address VARCHAR(80), role_id INT, is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0
  ) ENGINE=InnoDB`);
  const current = "Fixture initial password";
  const next = "Fixture replacement password";
  const hash = await bcrypt.hash(current, 4);
  for (const [id, role] of [[1, 1], [2, 2], [3, 2], [4, 2], [5, 2]]) {
    await db.execute("INSERT INTO users (user_id, full_name, email, password, role_id) VALUES (?, 'Fixture', ?, ?, ?)",
      [id, `fixture-${id}@example.test`, hash, role]);
  }
  const migration = async (direction) => db.query(await readFile(path.join(__dirname, "..", "..", "Database", "migrations",
    `010_add_user_session_version.${direction}.sql`), "utf8"));
  const [[beforeDdl]] = await db.query("SHOW CREATE TABLE users");
  const [beforeRows] = await db.query("SELECT * FROM users ORDER BY user_id");
  await migration("up");
  const [afterUp] = await db.query("SELECT * FROM users ORDER BY user_id");
  assert.deepEqual(afterUp, beforeRows.map((row) => ({ ...row, session_version: 0 })));
  await migration("down");
  assert.deepEqual(await db.query("SHOW CREATE TABLE users").then(([rows]) => rows[0]), beforeDdl);
  assert.deepEqual(await db.query("SELECT * FROM users ORDER BY user_id").then(([rows]) => rows), beforeRows);
  await migration("up");

  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: pool };
  const previous = process.env.JWT_SECRET;
  const secret = randomUUID();
  process.env.JWT_SECRET = secret;
  t.after(() => {
    delete require.cache[dbPath];
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  });
  const { authenticate, optionalAuthenticate, requireAdmin, requireSelfOrAdmin } = require("../middleware/authMiddleware");
  const app = express();
  app.use(express.json());
  app.use("/auth", require("../routes/authRoutes"));
  const identity = (req, res) => res.json({ id: req.user?.user_id ?? null });
  app.get("/required", authenticate, identity);
  app.get("/optional", optionalAuthenticate, identity);
  app.get("/admin", authenticate, requireAdmin, identity);
  app.get("/owner/:id", authenticate, requireSelfOrAdmin(), identity);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(route, { method = "GET", token, body } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(base + route, { method, headers, body: JSON.stringify(body) });
    return { status: response.status, data: await response.json(), retry: response.headers.get("Retry-After") };
  }
  const login = (id, password = current) => call("/auth/login", {
    method: "POST", body: { email: `fixture-${id}@example.test`, password },
  });
  const patch = (token, body = { current_password: current, new_password: next }) =>
    call("/auth/password", { method: "PATCH", token, body });
  const state = async (id) => (await db.execute("SELECT password, session_version FROM users WHERE user_id = ?", [id]))[0][0];
  const actor = await login(2);
  assert.equal(actor.status, 200);
  assert.equal(actor.data.user.password, undefined);
  const { token } = actor.data;
  const payload = jwt.decode(token);
  assert.equal(payload.session_version, 0);
  assert.equal(payload.exp - payload.iat, 7 * 24 * 3600);
  assert.equal((await call("/optional")).data.id, null);
  for (const version of [undefined, "0", -1, 1]) {
    const invalid = jwt.sign({ id: 2, session_version: version }, secret);
    assert.equal((await call("/required", { token: invalid })).status, 401);
    assert.equal((await call("/optional", { token: invalid })).status, 401);
  }
  const admin = (await login(1)).data.token;
  assert.equal((await call("/admin", { token: admin })).status, 200);
  assert.equal((await call("/admin", { token: jwt.sign({ id: 2, role_id: 1, session_version: 0 }, secret) })).status, 403);
  assert.equal((await call("/owner/3", { token })).status, 403);
  assert.equal((await patch()).status, 401);
  assert.equal((await patch(token, { current_password: "Incorrect fixture", new_password: next })).data.field, "current_password");
  assert.equal((await patch(token, { current_password: current, new_password: current })).data.field, "new_password");
  assert.equal((await patch(token, { current_password: current, new_password: "🙂".repeat(19) })).data.field, "new_password");
  assert.equal((await patch(token, { current_password: current, new_password: next, user_id: 3 })).status, 400);
  assert.deepEqual(await state(2), { password: hash, session_version: 0 });

  const racing = (await login(3)).data.token;
  // A second independently issued token represents another session on the same version.
  const otherSession = jwt.sign({ id: 3, session_version: 0, jti: randomUUID() }, secret);
  const results = await Promise.all([patch(racing), patch(otherSession)]);
  assert.deepEqual(results.map((item) => item.status).sort(), [200, 401]);
  assert.deepEqual(Object.keys(results.find((item) => item.status === 200).data), ["message"]);
  const changed = await state(3);
  assert.equal(changed.session_version, 1);
  assert.ok(await bcrypt.compare(next, changed.password));
  assert.equal(bcrypt.getRounds(changed.password), 10);
  assert.notEqual(changed.password, next);
  assert.equal((await login(3)).status, 400);
  assert.deepEqual(await state(2), { password: hash, session_version: 0 });
  for (const stale of [racing, otherSession]) {
    assert.equal((await call("/required", { token: stale })).data.code, "SESSION_REAUTH_REQUIRED");
    assert.equal((await call("/optional", { token: stale })).status, 401);
  }
  const fresh = (await login(3, next)).data.token;
  assert.equal(jwt.decode(fresh).session_version, 1);
  assert.equal((await call("/optional", { token: fresh })).data.id, 3);
  assert.equal((await call("/required", { token })).status, 200);

  const fault = (await login(4)).data.token;
  await db.query(`CREATE TRIGGER reject_fixture_password BEFORE UPDATE ON users FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'internal fixture failure'`);
  const failed = await patch(fault);
  assert.equal(failed.status, 500);
  assert.deepEqual(Object.keys(failed.data), ["message"]);
  assert.doesNotMatch(failed.data.message, /fixture|SQL|password/);
  assert.deepEqual(await state(4), { password: hash, session_version: 0 });
  await db.query("DROP TRIGGER reject_fixture_password");
  const blocker = await db.getConnection();
  let changing;
  try {
    await blocker.beginTransaction();
    const [[{ thread }]] = await blocker.query("SELECT CONNECTION_ID() AS thread");
    await blocker.execute("UPDATE users SET is_locked=1, session_version=session_version+1 WHERE user_id=4");
    changing = patch(fault);
    let waiting = false;
    for (let attempt = 0; attempt < 40 && !waiting; attempt++) {
      const [[{ n }]] = await db.execute(`SELECT COUNT(*) n FROM information_schema.INNODB_LOCK_WAITS w
        JOIN information_schema.INNODB_TRX t ON t.trx_id=w.blocking_trx_id WHERE t.trx_mysql_thread_id=?`, [thread]);
      waiting = Number(n) > 0;
      if (!waiting) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(waiting, "Password update must wait for the account row");
    await blocker.commit();
  } finally {
    await blocker.rollback();
    blocker.release();
  }
  assert.equal((await changing).status, 401);
  assert.deepEqual(await state(4), { password: hash, session_version: 1 });
  for (let i = 0; i < 5; i++) {
    assert.equal((await patch(token, { current_password: "Incorrect fixture", new_password: next })).status, i === 0 ? 400 : 429);
  }
  assert.ok(Number((await patch(token)).retry) > 0);
  await db.query("RENAME TABLE users TO unavailable_users");
  assert.equal((await call("/required", { token: fresh })).status, 500);
  assert.equal((await call("/optional", { token: fresh })).status, 500);
  await db.query("RENAME TABLE unavailable_users TO users");
});
