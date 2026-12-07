const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const { GroqIntentProvider } = require("../providers/groqIntentProvider");

test("Voucher thiếu trả 404, lỗi ghi voucher và lỗi đọc lại phí vận chuyển rollback", async (t) => {
  const secret = randomUUID();
  process.env.JWT_SECRET = secret;
  t.after(() => delete process.env.JWT_SECRET);
  let stage;
  const trace = [];
  const failure = new Error("PRIVATE_TEST_SQL");
  const connection = {
    beginTransaction: async () => trace.push("begin"),
    rollback: async () => trace.push("rollback"),
    commit: async () => trace.push("commit"),
    release: () => trace.push("release"),
    async execute(sql) {
      if (sql.includes("FROM users")) return [[{ role_id: 1, session_version: 0 }]];
      if (sql.includes("FROM vouchers") && stage === "missing") return [[]];
      if (sql.includes("INSERT INTO vouchers")) { trace.push("insert"); throw failure; }
      if (sql.includes("UPDATE shipping_policy")) { trace.push("update"); return []; }
      throw failure;
    },
    async query(sql) {
      assert.match(sql, /FROM shipping_policy/);
      if (trace.includes("update")) throw failure;
      return [[{ version: 1, flat_fee: 10, free_shipping_threshold: 500, is_active: 1 }]];
    },
  };
  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: {
    promise: () => ({ getConnection: async () => connection }),
    query: (_sql, _params, callback) => callback(null, [{ user_id: 1, role_id: 1, session_version: 0 }]),
  } };
  t.after(() => delete require.cache[dbPath]);
  const app = express();
  app.use(express.json());
  app.use("/vouchers", require("../routes/voucherRoutes"));
  app.use("/shipping", require("../routes/shippingPolicyRoutes"));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const voucher = {
    code: "FIXTURE", discount_type: "fixed", discount_value: 1, minimum_subtotal: 0,
    maximum_discount: null, starts_at: "2026-01-01T00:00:00Z", ends_at: "2027-01-01T00:00:00Z",
    is_active: true, total_limit: 1, per_customer_limit: 1,
  };
  for (const [name, method, path, body, status, operations] of [
    ["missing", "PUT", "/vouchers/9", { ...voucher, expected_version: 1 }, 404, []],
    ["write", "POST", "/vouchers", voucher, 500, ["insert"]],
    ["readback", "PUT", "/shipping", { flat_fee: 20, free_shipping_threshold: 500, is_active: true, expected_version: 1 }, 500, ["update"]],
  ]) {
    stage = name;
    trace.length = 0;
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method, body: JSON.stringify(body), headers: {
        "content-type": "application/json", authorization: "Bearer " + jwt.sign({ id: 1, session_version: 0 }, secret),
      },
    });
    assert.equal(response.status, status, name);
    assert.match(response.headers.get("content-type"), /^application\/json/);
    const result = await response.json();
    assert.deepEqual(Object.keys(result), ["message"]);
    assert.doesNotMatch(result.message, /PRIVATE_TEST_SQL/);
    assert.deepEqual(trace, ["begin", ...operations, "rollback", "release"]);
  }
});

test("Timeout khi đọc body provider giải phóng slot dùng chung", async (t) => {
  const keepAlive = setInterval(() => {}, 100);
  t.after(() => clearInterval(keepAlive));
  const stalled = new GroqIntentProvider({
    apiKey: "fixture-only", timeoutMs: 40,
    fetchImpl: async (_url, { signal }) => ({
      ok: true,
      json: () => new Promise((_resolve, reject) => {
        if (signal.aborted) reject(signal.reason);
        else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      }),
    }),
  });
  const healthy = new GroqIntentProvider({
    apiKey: "fixture-only",
    fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{
      finish_reason: "stop", message: { content: '{"intent":"EXPLAIN_FACT","clarification_required":false}' },
    }] }) }),
  });
  const input = { question: "Câu hỏi kiểm thử" };
  const timeout = assert.rejects(stalled.classifyIntent(input), { code: "TIMEOUT" });
  await assert.rejects(healthy.classifyIntent(input), { code: "CONCURRENCY_LIMIT" });
  await timeout;
  assert.equal((await healthy.classifyIntent(input)).intent, "EXPLAIN_FACT");
});

test("Analytics đọc cả ba tập trên cùng snapshot và trả kết nối khi query lỗi", async (t) => {
  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: { promise: () => ({}) } };
  t.after(() => delete require.cache[dbPath]);
  const { createRecommendationAnalyticsRepository } = require("../repositories/recommendationAnalyticsRepository");
  const filters = { from: new Date("2026-12-01"), to: new Date("2026-12-07") };
  for (const fail of [false, true]) {
    const trace = [];
    const failure = new Error("Lỗi đọc click fixture");
    const connection = {
      async query(sql) {
        trace.push(sql);
        if (/FROM recommendation_analytics_runs/.test(sql)) return [[{ run_id: "fixture" }]];
        if (fail && /FROM recommendation_analytics_clicks/.test(sql)) throw failure;
        return [[]];
      },
      async commit() { trace.push("commit"); },
      async rollback() { trace.push("rollback"); },
      release() { trace.push("release"); },
    };
    const repo = createRecommendationAnalyticsRepository({ getConnection: async () => connection });
    if (fail) await assert.rejects(repo.metrics(filters), failure);
    else assert.deepEqual(await repo.metrics(filters), { runs: [{ run_id: "fixture" }], results: [], clicks: [] });
    assert.equal(trace[0], "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    assert.equal(trace[1], "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY");
    for (const [index, table] of ["runs", "results", "clicks"].entries()) {
      assert.match(trace[index + 2], new RegExp("FROM recommendation_analytics_" + table));
    }
    assert.deepEqual(trace.slice(5), [fail ? "rollback" : "commit", "release"]);
  }
});
