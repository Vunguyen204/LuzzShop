const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const { createRateWindow } = require("../middleware/rateWindow");
const { OllamaIntentProvider } = require("../providers/ollamaIntentProvider");

async function start(t, mount) {
  const app = express();
  app.use(express.json());
  mount(app);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  return (path, options) => fetch("http://127.0.0.1:" + server.address().port + path, options);
}

test("public and authenticated routes sanitize injected DB faults", async (t) => {
  process.env.JWT_SECRET = randomUUID();
  const dbPath = require.resolve("../config/db");
  const error = Object.assign(new Error("private fixture"), {
    code: "ER_BAD_FIELD_ERROR", sql: "SELECT private fixture", sqlMessage: "private fixture",
    stack: "private fixture stack", host: "private fixture host",
  });
  require.cache[dbPath] = { exports: {
    query(sql, params, callback) {
      if (sql.includes("session_version") && sql.includes("FROM users")) {
        return callback(null, [{ user_id: params[0], role_id: params[0] === 1 ? 1 : 2, session_version: 0, is_locked: 0 }]);
      }
      return (callback || params)(error);
    },
  } };
  t.after(() => { delete require.cache[dbPath]; delete process.env.JWT_SECRET; });
  const call = await start(t, (app) => {
    for (const name of ["brand", "product", "productVariant", "user", "wishList"]) {
      app.use("/" + name, require("../routes/" + name + "Routes"));
    }
  });
  const authorization = "Bearer " + jwt.sign({ id: 1, session_version: 0 }, process.env.JWT_SECRET);
  for (const [method, path, legacyError, body] of [
    ["GET", "/brand", false], ["POST", "/brand", false, { brand_name: "Fixture", slug: "fixture" }],
    ["DELETE", "/brand/1", false], ["GET", "/product", true], ["GET", "/product/admin", true],
    ["POST", "/product", true, { product_name: "Fixture" }], ["GET", "/product/featured", true], ["GET", "/product/category/fixture", true],
    ["GET", "/product/search/fixture", true], ["PATCH", "/product/1/status", true, { status: 1 }],
    ["GET", "/productVariant/1", true], ["GET", "/user", false], ["GET", "/user/roles", false],
    ["GET", "/wishList/1", true], ["POST", "/wishList", true, { user_id: 1, product_id: 1 }],
    ["DELETE", "/wishList/1/1", true], ["GET", "/wishList/check/1/1", true],
  ]) {
    const response = await call(path, {
      method, headers: { authorization, "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
    assert.equal(response.status, 500, path);
    const data = await response.json();
    assert.deepEqual(Object.keys(data).sort(), legacyError ? ["error", "message"] : ["message"], path);
    assert.doesNotMatch(JSON.stringify(data), /private fixture|ER_BAD_FIELD_ERROR|SELECT/);
    if (legacyError) assert.equal(data.error, "DATABASE_ERROR");
  }
  assert.equal((await call("/user")).status, 401);
  const customer = "Bearer " + jwt.sign({ id: 2, session_version: 0 }, process.env.JWT_SECRET);
  assert.equal((await call("/wishList/1", { headers: { authorization: customer } })).status, 403);
});

test("bounded quota expires keys without evicting live buckets or counting rejected calls", () => {
  let now = 0;
  const quota = createRateWindow({ limit: 2, windowMs: 100, maxKeys: 1, clock: () => now });
  assert.equal(quota.take("one"), true);
  assert.equal(quota.take("one"), true);
  now = 99;
  assert.equal(quota.take("one"), false);
  assert.equal(quota.take("two"), false);
  now = 100;
  assert.equal(quota.take("two"), true);
  assert.equal(quota.take("one"), false);
});

test("real Chatbot route and store authorize reset and cap IP despite owner rotation", async (t) => {
  process.env.CHATBOT_ENABLED = "true";
  t.after(() => { delete process.env.CHATBOT_ENABLED; });
  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: { promise: () => ({}) } };
  t.after(() => { delete require.cache[dbPath]; });
  const call = await start(t, (app) => app.use("/chat", require("../routes/chatbotRoutes")));
  const post = (path, body, owner, forwarded) => call("/chat" + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...(owner && { "x-chat-session-owner": owner }),
      ...(forwarded && { "x-forwarded-for": forwarded }) },
    body: JSON.stringify(body),
  });
  const greeting = { message: "Xin chào" };
  const created = await post("/messages", greeting);
  assert.equal(created.status, 200);
  const { id, owner_token: owner } = (await created.json()).session;
  const reset = "/sessions/" + id + "/reset";
  assert.equal((await post(reset, {}, "wrong")).status, 409);
  assert.equal((await post("/messages", { ...greeting, session_id: id }, "wrong")).status, 409);
  assert.equal((await post("/messages", { ...greeting, session_id: id }, owner)).status, 200);
  assert.equal((await post(reset, {}, owner)).status, 200);
  assert.notEqual((await post("/messages", { ...greeting, session_id: id }, owner)).status, 200);
  for (let index = 0; index < 55; index += 1) {
    const response = await post("/messages", greeting, "fixture-" + index, "192.0.2." + (index + 1));
    assert.equal(response.status, index === 54 ? 429 : 200);
  }
});

test("Ollama instances share one in-flight slot and release it after timeout", async () => {
  const base = { endpoint: "http://127.0.0.1:11434", model: "fixture" };
  const pending = new OllamaIntentProvider({
    ...base, providerTimeoutMs: 25, fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }),
  });
  let calls = 0;
  const available = new OllamaIntentProvider({
    ...base, fetchImpl: async () => {
      calls += 1;
      return { ok: true, json: async () => ({ message: { content: '{"intent":"EXPLAIN_FACT","clarification_required":false}' } }) };
    },
  });
  const keepAlive = setTimeout(() => {}, 100);
  try {
    const first = assert.rejects(pending.classifyIntent({}), { code: "TIMEOUT" });
    await assert.rejects(available.classifyIntent({}), { code: "CONCURRENCY_LIMIT" });
    assert.equal(calls, 0);
    await first;
    assert.equal((await available.classifyIntent({})).intent, "EXPLAIN_FACT");
    const failures = [
      [async () => { throw new Error("fixture transport failure"); }, "UNAVAILABLE"],
      [async () => ({ ok: false, status: 503, json: async () => ({}) }), "UNAVAILABLE"],
      [async () => ({ ok: true, json: async () => { throw new SyntaxError("fixture"); } }), "INVALID_JSON"],
    ];
    for (const [fetchImpl, code] of failures) {
      const failing = new OllamaIntentProvider({ ...base, fetchImpl });
      await assert.rejects(failing.classifyIntent({}), { code });
      assert.equal((await available.classifyIntent({})).intent, "EXPLAIN_FACT");
    }
  } finally { clearTimeout(keepAlive); }
});
test("Analytics public route limits new IDs per IP and preserves deduplication and fail-open", async (t) => {
  const rows = new Map();
  let unavailable = false;
  const dbPath = require.resolve("../config/db");
  require.cache[dbPath] = { exports: { promise: () => ({
    async query(sql, [run_id, recommendation_id, source]) {
      if (unavailable) throw new Error("fixture DB unavailable: SELECT private_column");
      if (sql.includes("FROM recommendation_analytics_results")) return [[]];
      if (sql.includes("INSERT IGNORE")) {
        if (rows.has(run_id)) return [{ affectedRows: 0 }];
        rows.set(run_id, { run_id, recommendation_id, source });
        return [{ affectedRows: 1 }];
      }
      return [[rows.get(run_id)]];
    },
  }) } };
  t.after(() => { delete require.cache[dbPath]; });
  const servicePath = require.resolve("../services/recommendationAnalyticsService");
  const repoPath = require.resolve("../repositories/recommendationAnalyticsRepository");
  delete require.cache[servicePath];
  delete require.cache[repoPath];
  const call = await start(t, (app) => {
    const controllerPath = require.resolve("../controllers/recommendationAnalyticsController");
    delete require.cache[controllerPath];
    app.use("/analytics", require("../routes/recommendationAnalyticsRoutes").publicRouter);
  });
  const startEvent = () => ({
    event_type: "RECOMMENDATION_STARTED", run_id: randomUUID(), recommendation_id: randomUUID(),
  });
  const post = (body, index) => call("/analytics/events", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2." + index },
    body: JSON.stringify(body),
  });
  const event = startEvent();
  assert.equal((await post(event, 1)).status, 201);
  const duplicate = await post(event, 2);
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json()).duplicate, true);
  for (let index = 3; index <= 20; index += 1) {
    assert.equal((await post(startEvent(), index)).status, 201);
  }
  assert.equal((await post(startEvent(), 21)).status, 429);
  assert.equal(rows.size, 19);
  const invalid = await post({ ...startEvent(), event_type: "RECOMMENDATION_COMPLETED" }, 22);
  assert.equal(invalid.status, 400);
  const click = { event_type: "RECOMMENDATION_PRODUCT_CLICKED", run_id: event.run_id,
    product_id: 1, click_event_id: randomUUID() };
  const conflictResponse = await post(click, 23);
  assert.equal(conflictResponse.status, 400);
  assert.equal((await conflictResponse.json()).error.code, "PRODUCT_NOT_IN_RESULT");
  assert.equal(rows.size, 19);
  unavailable = true;
  t.mock.method(console, "error", () => {});
  const failed = await post(click, 24);
  assert.equal(failed.status, 500);
  const responseBody = await failed.json();
  assert.equal(responseBody.error.code, "INTERNAL_ERROR");
  assert.doesNotMatch(JSON.stringify(responseBody), /private_column|SELECT|fixture DB/);
  const { createRecommendationAnalyticsService } = require(servicePath);
  const warnings = [];
  const service = createRecommendationAnalyticsService({ logger: { warn: (...args) => warnings.push(args) } });
  assert.equal(await service.safeStart(event), null);
  assert.equal(warnings.length, 1);
});

test("Advisor returns 429 from its mounted route for one IP", async (t) => {
  const { ADVISOR_CONFIG } = require("../config/paddleAdvisorConfig");
  const call = await start(t, (app) => app.use("/finder", require("../routes/paddleFinderRoutes")));
  const send = (index) => call("/finder/advisor", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2." + index },
    body: "{}",
  });
  const allowance = Math.min(ADVISOR_CONFIG.limits.perMinute, ADVISOR_CONFIG.limits.perHour);
  for (let index = 0; index < allowance; index += 1) {
    const response = await send(index + 1);
    assert.notEqual(response.status, 429);
    await response.text();
  }
  const overQuota = await send(allowance + 1);
  assert.equal(overQuota.status, 429);
  assert.equal((await overQuota.json()).error.code, "ADVISOR_RATE_LIMITED");
});
