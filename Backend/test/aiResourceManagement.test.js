const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { test } = require("node:test");
const { GroqIntentProvider } = require("../providers/groqIntentProvider");
const { paddleAdvisorLimits, resetPaddleAdvisorLimitsForTests } = require("../middleware/paddleAdvisorLimits");
const { chatbotLimits, resetChatbotLimitsForTests } = require("../middleware/chatbotLimits");
const { ChatbotSessionStore } = require("../services/chatbotSessionStore");
const { CHATBOT_CONFIG } = require("../config/chatbotConfig");
const { ADVISOR_CONFIG } = require("../config/paddleAdvisorConfig");

function providerResponse() {
  return { ok: true, json: async () => ({ choices: [{
    finish_reason: "stop",
    message: { content: '{"intent":"EXPLAIN_FACT","clarification_required":false}' },
  }] }) };
}

test("Advisor và Chatbot chia sẻ một slot mô phỏng và lấy lại slot sau khi kết thúc", async (t) => {
  const base = { apiKey: "fixture-only" };
  const input = { question: "Đối chiếu vợt" };
  let attempt = 0;
  const alwaysAvailable = new GroqIntentProvider({ ...base, fetchImpl: async () => {
    attempt += 1;
    return providerResponse();
  } });
  const waiting = new GroqIntentProvider({ ...base, timeoutMs: 40, fetchImpl: (_url, { signal }) =>
    new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })),
  });
  const keepAlive = setInterval(() => {}, 100);
  t.after(() => clearInterval(keepAlive));
  const timeout = assert.rejects(waiting.classifyIntent(input), { code: "TIMEOUT" });
  await assert.rejects(alwaysAvailable.classifyIntent(input), { code: "CONCURRENCY_LIMIT" });
  assert.equal(attempt, 0);
  await timeout;
  assert.equal((await alwaysAvailable.classifyIntent(input)).intent, "EXPLAIN_FACT");

  const controller = new AbortController();
  const cancelled = assert.rejects(waiting.classifyIntent(input, { signal: controller.signal }), { code: "TIMEOUT" });
  controller.abort();
  await cancelled;
  assert.equal((await alwaysAvailable.classifyIntent(input)).intent, "EXPLAIN_FACT");
  for (const [fetchImpl, code] of [
    [async () => { throw new Error("Lỗi vận chuyển kiểm thử"); }, "UNAVAILABLE"],
    [async () => ({ ok: true, json: async () => ({ choices: [] }) }), "INVALID_OUTPUT"],
    [async () => ({ ok: false, status: 429 }), "RATE_LIMITED"],
  ]) {
    await assert.rejects(new GroqIntentProvider({ ...base, fetchImpl }).classifyIntent(input), { code });
    assert.equal((await alwaysAvailable.classifyIntent(input)).intent, "EXPLAIN_FACT");
  }
});

test("Quota mock Groq giữ giới hạn rolling theo phút và ngày", async (t) => {
  let now = 0;
  let sent = 0;
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "fetch", async () => { sent += 1; return providerResponse(); });
  const env = {
    GROQ_ENABLED: "true", GROQ_API_KEY: "fixture-only",
    GROQ_DEMO_QUESTIONS_JSON: '["Câu hỏi fixture"]',
    GROQ_MODEL: "openai/gpt-oss-20b",
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  const getProvider = require("../providers/configuredGroq").configuredGroq;
  const call = () => getProvider().classifyIntent({ question: "Câu hỏi fixture" });
  for (let minute = 0; minute < 10; minute += 1) {
    now = minute * 60_000;
    await call();
    await call();
    await assert.rejects(call(), { code: "RATE_LIMITED" });
  }
  now = 600_000;
  await assert.rejects(call(), { code: "RATE_LIMITED" });
  assert.equal(sent, 20);
  now = 86_400_000;
  await call();
  assert.equal(sent, 21);
});

test("Middleware nhả slot khi HTTP đóng và store giới hạn phiên rồi thu hồi theo TTL", () => {
  const invoke = (middleware, key = "127.0.0.1") => {
    const response = new EventEmitter();
    response.setHeader = () => {};
    response.status = (code) => { response.statusCode = code; return response; };
    response.json = () => response;
    middleware({ ip: key, get: () => null }, response, () => { response.admitted = true; });
    return response;
  };
  for (const [middleware, reset, globalLimit] of [
    [paddleAdvisorLimits, resetPaddleAdvisorLimitsForTests, ADVISOR_CONFIG.limits.globalConcurrency],
    [chatbotLimits, resetChatbotLimitsForTests, CHATBOT_CONFIG.limits.globalConcurrency],
  ]) {
    reset();
    const active = Array.from({ length: globalLimit }, (_, index) => invoke(middleware, "fixture-ip-" + index));
    assert.ok(active.every((response) => response.admitted));
    assert.equal(invoke(middleware).statusCode, 429);
    active[0].emit("close");
    active[0].emit("finish");
    const replacement = invoke(middleware, "fixture-replacement");
    assert.equal(replacement.admitted, true);
    assert.equal(invoke(middleware).statusCode, 429);
    active.slice(1).forEach((response) => response.emit("finish"));
    replacement.emit("finish");
    assert.equal(invoke(middleware).admitted, true);
    reset();
  }
  let now = 0;
  const store = new ChatbotSessionStore({
    ...CHATBOT_CONFIG.session, maxSessions: 2, idleTtlMs: 100,
  }, { now: () => now });
  store.acquire();
  store.acquire();
  assert.throws(() => store.acquire(), { code: "SESSION_CAPACITY_REACHED" });
  now = 101;
  store.acquire();
  assert.equal(store.sessions.size, 1);
});
