const assert = require("node:assert/strict");
const { createHash, randomUUID, randomBytes } = require("node:crypto");
const { once } = require("node:events");
const { readFile } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
const { test } = require("node:test");
const express = require("express");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");

const port = Number(process.env.LUZZ_RESET_TEST_PORT);
const database = process.env.LUZZ_RESET_TEST_SCHEMA;
const mailpit = "http://127.0.0.1:8025";
const hashToken = (token) => createHash("sha256").update(token, "ascii").digest();

test("password reset uses MariaDB atomically and sends only through local Mailpit", {
  skip: !port || !database ? "Requires isolated MariaDB and local Mailpit" : false,
}, async (t) => {
  assert.ok(port > 1024 && port !== 3306);
  assert.match(database, /^luzz_reset_uat_[a-f0-9]{32}$/);
  const dbPool = mysql.createPool({ host: "127.0.0.1", port, user: "root", database });
  const db = dbPool.promise();
  t.after(() => db.end());
  await db.query(`CREATE TABLE users (
    user_id INT PRIMARY KEY, full_name VARCHAR(80), email VARCHAR(100) UNIQUE, password VARCHAR(255),
    phone VARCHAR(20), address VARCHAR(80), role_id INT, session_version INT UNSIGNED NOT NULL DEFAULT 0, is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0
  ) ENGINE=InnoDB`);
  const initial = "Fixture existing password";
  const next = "Fixture replacement password";
  const initialHash = await bcrypt.hash(initial, 4);
  const prefix = randomUUID();
  const email = (id) => `${prefix}-${id}@example.test`;
  for (const id of [1, 2, 3, 4, 5]) {
    await db.execute("INSERT INTO users (user_id, full_name, email, password, role_id) VALUES (?, 'Fixture', ?, ?, 2)",
      [id, email(id), initialHash]);
  }
  const [baseline] = await db.query("SELECT * FROM users ORDER BY user_id");
  const [[baselineDDL]] = await db.query("SHOW CREATE TABLE users");
  const migration = async (direction) => db.query(await readFile(path.join(__dirname, "..", "..", "Database", "migrations",
    `011_create_password_reset_tokens.${direction}.sql`), "utf8"));
  await migration("up");
  await migration("down");
  assert.deepEqual((await db.query("SHOW TABLES"))[0].map(Object.values).flat(), ["users"]);
  assert.deepEqual((await db.query("SHOW CREATE TABLE users"))[0][0], baselineDDL);
  assert.deepEqual((await db.query("SELECT * FROM users ORDER BY user_id"))[0], baseline);
  await migration("up");

  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: dbPool };
  const config = {
    NODE_ENV: "test", JWT_SECRET: randomUUID(), PASSWORD_RESET_ENABLED: "true",
    PASSWORD_RESET_SMTP_HOST: "127.0.0.1", PASSWORD_RESET_SMTP_PORT: "1025",
    PASSWORD_RESET_FRONTEND_URL: "http://127.0.0.1:5173", PASSWORD_RESET_FROM: "sandbox@example.test",
  };
  const previous = Object.fromEntries(Object.keys(config).map((key) => [key, process.env[key]]));
  Object.assign(process.env, config);
  t.after(() => {
    delete require.cache[dbPath];
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const warning = t.mock.method(console, "warn", () => {});
  const app = express();
  app.use(express.json());
  app.use("/auth", require("../routes/authRoutes"));
  app.get("/session", require("../middleware/authMiddleware").authenticate, (_req, res) => res.json({ valid: true }));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(route, method, body, token) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(base + route, { method, headers, body: JSON.stringify(body) });
    return { status: response.status, data: await response.json() };
  }
  const forgot = (id) => call("/auth/forgot-password", "POST", { email: email(id) });
  const reset = (token, password = next) => call("/auth/reset-password", "POST", { token, new_password: password });
  const login = (id, password = initial) => call("/auth/login", "POST", { email: email(id), password });
  const state = async (id) => (await db.execute("SELECT password, session_version FROM users WHERE user_id = ?", [id]))[0][0];
  const tokens = async (id) => (await db.execute(`
    SELECT token_hash, used_at, TIMESTAMPDIFF(MINUTE, created_at, expires_at) AS minutes
    FROM password_reset_tokens WHERE user_id = ? ORDER BY reset_id
  `, [id]))[0];
  async function until(probe) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const result = await probe();
      if (result) return result;
      await delay(60);
    }
    throw new Error("Timed out waiting for isolated fixture");
  }
  async function links(id, count) {
    const messages = await until(async () => {
      const { messages } = await (await fetch(mailpit + "/api/v1/messages?limit=50")).json();
      const matches = messages.filter((item) => item.To.some((to) => to.Address === email(id)));
      return matches.length >= count ? matches : null;
    });
    await until(async () => (await tokens(id)).length >= count);
    return Promise.all(messages.map(async (message) => {
      const { Text } = await (await fetch(mailpit + "/api/v1/message/" + message.ID)).json();
      const link = new URL(Text.match(/https?:\/\/[^\s]+/)[0]);
      assert.ok(link.origin === config.PASSWORD_RESET_FRONTEND_URL && link.pathname === "/reset-password");
      assert.equal(link.search, "");
      const token = new URLSearchParams(link.hash.slice(1)).get("token");
      assert.ok(typeof token === "string" && Buffer.from(token, "base64url").length === 32);
      return token;
    }));
  }

  const before = (await login(1)).data.token;
  assert.equal((await call("/auth/forgot-password", "POST", { email: "invalid" })).status, 400);
  const firstResponses = await Promise.all([forgot(1), forgot(1), forgot(99)]);
  assert.deepEqual(firstResponses[0], firstResponses[2]);
  assert.equal(firstResponses[1].status, 202);
  assert.deepEqual(Object.keys(firstResponses[0].data), ["message"]);
  const received = await links(1, 2);
  const rows = await tokens(1);
  assert.equal(rows.length, 2);
  assert.ok(rows[0].used_at && !rows[1].used_at);
  assert.ok(rows.every((row) => row.token_hash.length === 32 && row.minutes === 20));
  const live = received.find((token) => hashToken(token).equals(rows[1].token_hash));
  const old = received.find((token) => hashToken(token).equals(rows[0].token_hash));
  assert.ok(live && old && live !== old);
  assert.equal((await reset(old)).status, 400);
  assert.equal((await reset(randomBytes(32).toString("base64url"))).status, 400);
  assert.equal((await reset(live, "🙂".repeat(19))).data.field, "new_password");
  assert.equal((await reset(live, initial)).data.field, "new_password");
  const results = await Promise.all([reset(live), reset(live)]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 400]);
  assert.deepEqual(Object.keys(results.find((result) => result.status === 200).data), ["message"]);
  assert.equal((await reset(live)).status, 400);
  assert.equal((await login(1)).status, 400);
  assert.equal((await login(1, next)).status, 200);
  assert.equal((await state(1)).session_version, 1);
  assert.equal((await call("/session", "GET", undefined, before)).status, 401);
  assert.equal((await forgot(99)).status, 202);
  assert.equal((await forgot(99)).status, 202);
  assert.equal((await forgot(99)).status, 429);

  await forgot(2);
  const [expired] = await links(2, 1);
  await db.execute("UPDATE password_reset_tokens SET expires_at = UTC_TIMESTAMP(3) - INTERVAL 1 SECOND WHERE user_id = 2");
  assert.equal((await reset(expired)).status, 400);
  assert.deepEqual(await state(2), { password: initialHash, session_version: 0 });

  await forgot(3);
  const [previouslyIssued] = await links(3, 1);
  const actor = (await login(3)).data.token;
  assert.equal((await call("/auth/password", "PATCH", { current_password: initial, new_password: next }, actor)).status, 200);
  assert.equal((await reset(previouslyIssued)).status, 400);
  assert.equal((await state(3)).session_version, 1);

  await forgot(4);
  const [rollback] = await links(4, 1);
  await db.query(`CREATE TRIGGER reject_token_consumption BEFORE UPDATE ON password_reset_tokens FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'internal fixture failure'`);
  const failure = await reset(rollback);
  assert.equal(failure.status, 500);
  assert.doesNotMatch(failure.data.message, /fixture|SQL/);
  assert.deepEqual(await state(4), { password: initialHash, session_version: 0 });
  assert.equal((await tokens(4))[0].used_at, null);
  await db.query("DROP TRIGGER reject_token_consumption");
  assert.equal((await reset(rollback)).status, 200);

  const unavailableSmtp = require("node:net").createServer((socket) => socket.end());
  unavailableSmtp.listen(0, "127.0.0.1");
  await once(unavailableSmtp, "listening");
  t.after(() => new Promise((resolve) => unavailableSmtp.close(resolve)));
  await forgot(5);
  const [beforeLock] = await links(5, 1);
  process.env.PASSWORD_RESET_SMTP_PORT = String(unavailableSmtp.address().port);
  assert.deepEqual(await forgot(5), firstResponses[0]);
  await until(() => warning.mock.callCount() > 0);
  assert.deepEqual(warning.mock.calls[0].arguments, ["Password reset sandbox delivery failed"]);
  assert.equal((await tokens(5)).length, 1);
  assert.equal((await tokens(5))[0].used_at, null);
  assert.deepEqual(await state(5), { password: initialHash, session_version: 0 });
  process.env.PASSWORD_RESET_SMTP_PORT = "1025";
  const oldSession = (await login(5)).data.token;
  const blocker = await db.getConnection();
  let inFlight;
  let dispatched;
  const resetDispatched = new Promise((resolve) => { dispatched = resolve; });
  const observe = (connection) => {
    const execute = connection.execute;
    connection.execute = function (sql, params, callback) {
      const result = execute.call(this, sql, params, callback);
      if (sql.startsWith("SELECT password, session_version, is_locked") && params[0] === 5) dispatched();
      return result;
    };
  };
  dbPool.on("acquire", observe);
  try {
    await blocker.beginTransaction();
    await blocker.execute("UPDATE users SET is_locked=1, session_version=session_version+1 WHERE user_id=5");
    inFlight = reset(beforeLock);
    const reached = await Promise.race([resetDispatched.then(() => "dispatched"),
      inFlight.then((result) => `returned ${result.status}`), delay(4000, "timeout", { ref: false })]);
    assert.equal(reached, "dispatched");
    await blocker.commit();
  } finally {
    dbPool.off("acquire", observe);
    await blocker.rollback();
    blocker.release();
  }
  assert.equal((await inFlight).status, 400);
  assert.equal((await login(5)).status, 403);
  assert.equal((await call("/auth/password", "PATCH", { current_password: initial, new_password: next }, oldSession)).status, 401);
  assert.deepEqual(await forgot(5), firstResponses[0]);
  await delay(250);
  assert.equal((await tokens(5)).length, 1);
  const { messages } = await (await fetch(mailpit + "/api/v1/messages?limit=50")).json();
  assert.equal(messages.filter((item) => item.To.some((to) => to.Address === email(5))).length, 1);
  assert.deepEqual(await state(5), { password: initialHash, session_version: 1 });
  await db.execute("UPDATE users SET is_locked=0, session_version=session_version+1 WHERE user_id=5");
  assert.equal((await reset(beforeLock)).status, 400);
  assert.equal((await call("/session", "GET", undefined, oldSession)).status, 401);
  assert.equal((await login(5)).status, 200);
  const ipStatuses = [];
  for (let id = 200; id < 222; id++) ipStatuses.push((await forgot(id)).status);
  assert.ok(ipStatuses.includes(202) && ipStatuses.includes(429));
  assert.equal(ipStatuses.at(-1), 429);
  process.env.NODE_ENV = "production";
  assert.equal((await forgot(1)).status, 503);
});
