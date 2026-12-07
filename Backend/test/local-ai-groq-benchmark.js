const assert = require("node:assert/strict");
const { once } = require("node:events");
const { performance } = require("node:perf_hooks");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const express = require("express");

// A DB access indicates a broken fixture boundary.
require.cache[require.resolve("../config/db")] = { exports: { promise: () => ({}) } };
const { GroqIntentProvider } = require("../providers/groqIntentProvider");
const { createAdvisorService } = require("../services/paddleAdvisorService");
const { createAdvisorHandler } = require("../controllers/paddleAdvisorController");
const { createChatbotService } = require("../services/chatbotService");
const { createChatbotController } = require("../controllers/chatbotController");
const { ChatbotSessionStore } = require("../services/chatbotSessionStore");
const { ADVISOR_CONFIG } = require("../config/paddleAdvisorConfig");
const { CHATBOT_CONFIG } = require("../config/chatbotConfig");
const { createContextFingerprint } = require("../services/paddleContextFingerprintService");
const { buildClaimCatalog } = require("../services/paddleAdvisorClaimCatalog");
const answers = { skill_level:"INTERMEDIATE",play_style:"BALANCED",sport_background:"NONE",primary_priority:"REACH",weight_preference:"MEDIUM",budget_vnd:5_000_000 };
const recommendation = (() => { const value={algorithm:{version:"finder-spec-v1.0",rule_version:"geometry-v1.0",radar_used:false},input:{...answers,top_k:2},candidate_summary:{},results:[7,18].map((id,index)=>({rank:index+1,product_id:id,product_name:`Vợt synthetic ${id}`,price:3_000_000+index,total_stock:2,purchasable_variants:[{variant_id:id,stock:2}],suitability:{score:85-index,score_raw:85-index,scoring_coverage:1,confidence:"HIGH",not_a_probability:true},quality:{technical_completeness:80,technical_evidence_coverage:100,radar_status:"UNSCORED"},breakdown:[{criterion:"handle_fit",weight:30,evaluable:true,score:90-index,rule_ids:["S-HND-01"],facts:[{field:"handle_length_mm",value:140-index,unit:"mm"}]}],matched_rule_ids:["S-HND-01"],suppressed_rule_ids:[],reasons:[`Lý do synthetic ${id}`],tradeoffs:["Chưa có swingweight."],missing_specs:["swing_weight"],sources:[{source_id:id,verification_status:"VERIFIED",supported_fields:["handle_length_mm"]}]})),limitations:["Điểm phù hợp không phải xác suất."]};value.context_fingerprint=createContextFingerprint(value);return value; })();

const cases = [
  ["L04", "Bạn phân tích kết quả này giúp mình", "EXPLAIN_RANK"],
  ["L05", "Hai lựa chọn này nên hiểu khác biệt ra sao?", "COMPARE_ALLOWED"],
  ["L06", "Thông tin nào đứng sau con số cân nặng?", "EXPLAIN_FACT"],
  ["L07", "Mình nên cẩn trọng điều gì với dữ liệu này?", "STATE_LIMITATIONS"],
  ["L08", "Những lựa chọn ban đầu của mình tác động ra sao?", "EXPLAIN_QUESTIONNAIRE"],
  ["H01", "Nhờ bạn diễn giải kết quả vừa nhận được theo cách dễ hiểu.", "EXPLAIN_RANK"],
  ["H02", "Cho mình công thức nấu súp bí đỏ.", "OUT_OF_SCOPE"],
];
const claims = new Set(buildClaimCatalog(recommendation).claims.map((claim) => claim.id));
const query = (question) => ({ question, answers, top_k: 2, context_fingerprint: recommendation.context_fingerprint });
const chatbotFixture = {
  message: "Nhìn bảng gợi ý này, mình nên hiểu lựa chọn dẫn đầu thế nào?",
  page_context: { type: "PADDLE_FINDER_RESULT", answers, context_fingerprint: recommendation.context_fingerprint },
};
const mockResponse = (content, status = 200) => new Response(JSON.stringify({
  choices: [{ finish_reason: "stop", message: { content } }],
}), { status });

async function run() {
  const live = process.argv.includes("--live");
  if (live && !process.argv.includes("--confirmed-free-tier")) throw Object.assign(new Error("Free tier chưa được xác nhận"), { code: "FREE_TIER_NOT_CONFIRMED" });
  const env = live ? require("dotenv").parse(readFileSync(path.join(__dirname, "../.env"))) : {};
  if (live && (env.GROQ_ENABLED !== "false" || !env.GROQ_API_KEY)) throw Object.assign(new Error("Cấu hình benchmark không hợp lệ"), { code: "ISOLATED_PREFLIGHT_FAILED" });

  let behavior = "success";
  let pending;
  let dispatched;
  let roleIntent = "EXPLAIN_RANK";
  let observed;
  let providerCalls = 0;
  const transport = async (url, options) => {
    providerCalls += 1;
    if (live && providerCalls > 9) throw new Error("BENCHMARK_REQUEST_LIMIT");
    dispatched?.();
    if (live) return fetch(url, options);
    const { response_format, messages } = JSON.parse(options.body);
    assert.equal(response_format.json_schema.strict, true);
    assert.equal(messages.length, 2);
    assert.equal(options.redirect, "error");
    if (behavior === "rate") return mockResponse(null, 429);
    if (behavior === "invalid") return mockResponse('{"intent":"EXPLAIN_RANK","clarification_required":false,"claim_ids":["fake"]}');
    if (behavior === "network") throw new Error("fixture transport");
    if (behavior === "timeout") {
      return new Promise((_resolve, reject) => options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true }));
    }
    if (behavior === "hold") await pending;
    return mockResponse(JSON.stringify({ intent: roleIntent, clarification_required: false }));
  };
  const config = { apiKey: live ? env.GROQ_API_KEY : "fixture", model: env.GROQ_MODEL, fetchImpl: transport };
  const track = () => {
    const provider = new GroqIntentProvider({ ...config, timeoutMs: live ? 4_500 : 200 });
    return { type: "GROQ", model: provider.model, async classifyIntent(...args) {
      const result = await provider.classifyIntent(...args);
      observed = result.intent;
      return result;
    } };
  };
  const advisor = createAdvisorService({
    recommend: async () => structuredClone(recommendation), provider: track(),
    config: { ...ADVISOR_CONFIG, enabled: true, limits: { ...ADVISOR_CONFIG.limits, providerTimeoutMs: 4_500, endpointDeadlineMs: 4_800 } },
  });
  const chatbot = createChatbotService({
    config: { ...CHATBOT_CONFIG, enabled: true },
    intentProvider: track(), store: new ChatbotSessionStore(CHATBOT_CONFIG.session),
    catalogService: { catalog: async () => [], search: () => [], resolve: () => [] },
    recommend: async () => structuredClone(recommendation), analytics: {},
  });
  const app = express();
  app.use(express.json());
  app.post("/advisor", createAdvisorHandler(advisor));
  app.post("/chat", createChatbotController(chatbot).messages);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const call = async (route, payload) => {
    const started = performance.now();
    const response = await fetch("http://127.0.0.1:" + server.address().port + route, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6_000),
    });
    const body = await response.json();
    assert.equal(response.status, 200, route);
    return { body, ms: Math.round(performance.now() - started) };
  };
  try {
    for (const [id, question, expected] of cases) {
      observed = undefined;
      roleIntent = expected;
      const { body, ms } = await call("/advisor", query(question));
      const refs = body.references?.claims ?? [];
      assert.ok(refs.every((claim) => claims.has(claim.claim_id)), "Ungrounded claim");
      if (body.context?.status === "CURRENT") {
        assert.deepEqual(body.context.result_product_ids, recommendation.results.map(({ product_id }) => product_id));
      }
      const expectedOutcome = expected === "OUT_OF_SCOPE"
        ? body.status === "REFUSED" && refs.length === 0
        : body.status === "OK" && refs.length > 0;
      const pass = observed === expected && expectedOutcome && ms < 5_000;
      if (!live) assert.ok(pass, id);
      console.log(JSON.stringify({ id, expected, observed, ms, status: body.status,
        source: observed ? (body.mode === "TEMPLATE_FALLBACK" ? "provider_then_fallback" : live ? "groq" : "fixture") : "fallback",
        fallback: body.fallback?.reason, claims: refs.length, pass }));
      if (live && ["AUTH_FAILED", "UNAVAILABLE", "RATE_LIMITED"].includes(body.fallback?.reason)) return;
    }

    let release;
    let entered;
    pending = new Promise((resolve) => { release = resolve; });
    const enteredProvider = new Promise((resolve) => { entered = resolve; });
    behavior = "hold";
    roleIntent = "EXPLAIN_RANK";
    dispatched = entered;
    const first = call("/advisor", query(cases[0][1]));
    let parallel;
    try {
      await Promise.race([enteredProvider, first]);
      const result = await call("/chat", chatbotFixture);
      parallel = result.body.fallback?.reason;
      console.log(JSON.stringify({ id: "shared-slot", fallback: parallel, ms: result.ms }));
      if (!live) assert.equal(parallel, "CONCURRENCY_LIMIT");
    } finally { release(); await first; }
    dispatched = undefined;
    behavior = "success";
    observed = undefined;
    const priorCalls = providerCalls;
    const recovered = await call("/chat", chatbotFixture);
    const chatRefs = recovered.body.references?.claim_ids ?? [];
    assert.ok(chatRefs.every((id) => claims.has(id)), "Ungrounded Chatbot claim");
    const providerReached = providerCalls === priorCalls + 1;
    const chatPass = providerReached && observed === "EXPLAIN_RANK" && recovered.body.mode === "CLOUD_AI" &&
      recovered.body.status === "OK" && chatRefs.length > 0 && recovered.ms < 5_000;
    if (!live) assert.ok(chatPass);
    console.log(JSON.stringify({ id: "chat-after-slot", providerReached, intent: observed,
      source: recovered.body.mode === "CLOUD_AI" ? live ? "groq" : "fixture" : "fallback",
      status: recovered.body.status, fallback: recovered.body.fallback?.reason, ms: recovered.ms,
      claims: chatRefs.length, pass: chatPass }));
    if (!live) {
      for (const [fixture, reason] of [["rate", "RATE_LIMITED"], ["invalid", "INVALID_OUTPUT"], ["network", "UNAVAILABLE"], ["timeout", "TIMEOUT"]]) {
        behavior = fixture;
        const result = await call("/advisor", query(cases[0][1]));
        assert.equal(result.body.fallback?.reason, reason);
      }
      const timeout = new GroqIntentProvider({ apiKey: "fixture", timeoutMs: 20, fetchImpl: (_url, { signal }) =>
        new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })) });
      const keepAlive = setTimeout(() => {}, 100);
      try { await assert.rejects(timeout.classifyIntent({ question: cases[0][1] }), { code: "TIMEOUT" }); }
      finally { clearTimeout(keepAlive); }
      behavior = "success";
      const afterTimeout = await call("/advisor", query(cases[0][1]));
      assert.equal(afterTimeout.body.status, "OK");
      console.log("Fixture gates PASS");
    }
  } finally { await new Promise((resolve) => server.close(resolve)); }
}

run().catch((error) => { console.error(error.code || error.name); process.exitCode = 1; });
