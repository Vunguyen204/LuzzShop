const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");

test("category routes sanitize database errors and keep authorization and validation responses", async (t) => {
  const error = Object.assign(new Error("fixture internal message"), {
    code: "ER_BAD_FIELD_ERROR",
    sql: "SELECT fixture_internal_field",
    sqlMessage: "fixture SQL diagnostics",
    connection: "fixture connection details",
  });
  let stage;
  let rollbackCount = 0;
  let releaseCount = 0;
  const connection = {
    async beginTransaction() { if (stage === "begin") throw error; },
    async query(sql) {
      if (sql.startsWith("SELECT") && stage !== "lock") return [[{ category_id: 1, parent_id: null }]];
      if (stage === "commit") return [{ affectedRows: 1 }];
      throw error;
    },
    async commit() { throw error; },
    async rollback() { rollbackCount += 1; },
    release() { releaseCount += 1; },
  };
  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: {
    query(sql, params, callback) {
      if (sql.includes("FROM users")) {
        return callback(null, [{ user_id: params[0], role_id: params[0] === 1 ? 1 : 2, session_version: 0 }]);
      }
      (callback || params)(error);
    },
    promise: () => ({ async getConnection() {
      if (stage === "connect") throw error;
      return connection;
    } }),
  } };
  t.after(() => { delete require.cache[dbPath]; });
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = randomUUID();
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  const log = t.mock.method(console, "error", () => {});
  const app = express();
  app.use(express.json());
  app.use("/categories", require("../routes/categoryRoutes"));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");

  async function call(method, path, { actor = 1, body = {} } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (actor !== null) headers.Authorization = `Bearer ${jwt.sign({ id: actor, session_version: 0 }, process.env.JWT_SECRET)}`;
    const response = await fetch(`http://127.0.0.1:${server.address().port}/categories${path}`, {
      method, headers, body: method === "GET" ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }

  const failures = [
    ["GET", "/", "list", "Lỗi lấy danh mục"],
    ["GET", "/parents", "list-parents", "Lỗi lấy danh mục cha"],
    ["GET", "/fixture", "get-by-slug", "Lỗi lấy danh mục"],
    ["POST", "/", "create", "Lỗi thêm danh mục", "connect"],
    ["POST", "/", "create", "Lỗi thêm danh mục", "begin"],
    ["POST", "/", "create", "Lỗi thêm danh mục", "lock"],
    ["POST", "/", "create", "Lỗi thêm danh mục", "write"],
    ["PUT", "/1", "update", "Lỗi cập nhật danh mục", "write"],
    ["PUT", "/1", "update", "Lỗi cập nhật danh mục", "commit"],
    ["DELETE", "/1", "delete", "Lỗi xóa danh mục"],
  ];
  for (const [method, path, operation, message, failAt] of failures) {
    stage = failAt;
    assert.deepEqual(await call(method, path), { status: 500, data: { message } });
    assert.deepEqual(log.mock.calls.at(-1).arguments, [
      "Category database operation failed", { operation, code: "ER_BAD_FIELD_ERROR" },
    ]);
  }
  assert.equal(rollbackCount, 5);
  assert.equal(releaseCount, 5);

  for (const [method, path] of [["POST", "/"], ["PUT", "/1"], ["DELETE", "/1"]]) {
    assert.equal((await call(method, path, { actor: null })).status, 401);
    assert.equal((await call(method, path, { actor: 2 })).status, 403);
  }
  assert.deepEqual(await call("POST", "/", { body: { parent_id: -1 } }), {
    status: 400, data: { field: "parent_id", message: "Danh mục cha không hợp lệ." },
  });
  assert.deepEqual(await call("PUT", "/99"), {
    status: 404, data: { message: "Không tìm thấy danh mục." },
  });
  assert.equal(log.mock.callCount(), failures.length);
});
