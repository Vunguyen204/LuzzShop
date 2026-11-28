const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
require("dotenv").config({ quiet: true });
const { createAdvisorHandler } = require("../controllers/paddleAdvisorController");
const { createAdvisorService } = require("../services/paddleAdvisorService");
const { createContextFingerprint } = require("../services/paddleContextFingerprintService");
const { MockAIProvider } = require("../providers/mockAIProvider");
const { AdvisorCircuitBreaker } = require("../services/paddleAdvisorCircuitBreaker");
const { AdvisorBudgetGuard } = require("../services/paddleAdvisorBudgetGuard");
const { advisorBodyLimit, paddleAdvisorLimits, resetPaddleAdvisorLimitsForTests } = require("../middleware/paddleAdvisorLimits");

after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 50));
  await require("../config/db").promise().end();
});

const answers = {
  skill_level: "INTERMEDIATE", play_style: "BALANCED", sport_background: "NONE",
  primary_priority: "REACH", weight_preference: "MEDIUM", budget_vnd: 5_000_000,
};

const snapshot = () => {
  const value = {
    algorithm: { version: "finder-spec-v1.0", rule_version: "geometry-v1.0", radar_used: false },
    input: { ...answers, top_k: 3 }, candidate_summary: {},
    results: [{
      rank: 1, product_id: 7, product_name: "Vợt kiểm thử", price: 3_590_000, total_stock: 2,
      purchasable_variants: [{ variant_id: 1, stock: 2 }],
      suitability: { score: 80, score_raw: 80, scoring_coverage: 1, confidence: "HIGH", not_a_probability: true },
      quality: { technical_completeness: 80, technical_evidence_coverage: 100, radar_status: "UNSCORED" },
      breakdown: [{ criterion: "handle_fit", weight: 30, evaluable: true, score: 100, rule_ids: ["S-HND-TENNIS-01"], facts: [{ field: "handle_length_mm", value: 145, unit: "mm" }] }],
      matched_rule_ids: ["S-HND-TENNIS-01"], suppressed_rule_ids: [], reasons: ["Cán dài phù hợp nhu cầu."],
      tradeoffs: ["Chưa có swingweight."], missing_specs: ["swing_weight"],
      sources: [{ source_id: 1, verification_status: "VERIFIED", supported_fields: ["handle_length_mm"] }],
    }], limitations: ["Điểm phù hợp không phải xác suất."],
  };
  value.context_fingerprint = createContextFingerprint(value); return value;
};

const start = async (service) => {
  const app = express(); app.use(express.json());
  app.post("/api/paddle-finder/advisor", advisorBodyLimit, paddleAdvisorLimits, createAdvisorHandler(service));
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  return { server, url: `http://127.0.0.1:${server.address().port}/api/paddle-finder/advisor` };
};

test("POST Advisor returns grounded MOCK response and rejects context drift", async () => {
  resetPaddleAdvisorLimitsForTests(); const current = snapshot();
  const service = createAdvisorService({
    recommend: async () => current, provider: new MockAIProvider(),
    config: { enabled: true, limits: { endpointDeadlineMs: 10_000, providerTimeoutMs: 500, inputTokens: 4_096, outputTokens: 500 } },
    circuit: new AdvisorCircuitBreaker(), budget: new AdvisorBudgetGuard({ dailyRequests: 10 }),
  });
  const { server, url } = await start(service);
  try {
    const valid = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: "Vì sao cây này phù hợp?", answers, top_k: 3, context_fingerprint: current.context_fingerprint }) });
    assert.equal(valid.status, 200); const body = await valid.json();
    assert.equal(body.mode, "DETERMINISTIC"); assert.equal(body.context.context_fingerprint, current.context_fingerprint);
    assert.deepEqual(body.references.product_ids, [7]);

    const stale = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: "Giải thích", answers, top_k: 3, context_fingerprint: `advisor-context-v1:${"0".repeat(64)}` }) });
    assert.equal(stale.status, 409); assert.equal((await stale.json()).error.code, "CONTEXT_CHANGED");
  } finally { await new Promise((resolve) => server.close(resolve)); resetPaddleAdvisorLimitsForTests(); }
});
