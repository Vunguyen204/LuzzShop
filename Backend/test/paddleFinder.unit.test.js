const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateRecommendationRequest, FinderValidationError } = require("../validators/paddleFinderValidator");
const { bandOf, representativeWeight, resolvePreferences, scoreCandidate, compareRanked } = require("../services/paddleScoringService");

const answers = (overrides = {}) => ({
  skill_level: "INTERMEDIATE", play_style: "BALANCED", sport_background: "NONE",
  primary_priority: "BALANCED", weight_preference: "MEDIUM", budget_vnd: 8_000_000, ...overrides,
});
const candidate = (specOverrides = {}, supported = ["average_weight_g", "paddle_width_mm", "paddle_length_mm", "handle_length_mm"]) => ({
  spec: {
    average_weight_g: 230, static_weight_min_g: null, static_weight_max_g: null,
    paddle_width_mm: 190, paddle_length_mm: 418, handle_length_mm: 140,
    swing_weight: null, power_score: null, ...specOverrides,
  },
  sources: [{ verification_status: "VERIFIED", supported_fields: supported }],
});

test("validates required/optional answers and rejects client-owned configuration", () => {
  const valid = validateRecommendationRequest({ answers: answers(), top_k: 5 });
  assert.equal(valid.top_k, 5);
  assert.equal(valid.answers.sport_background, "NONE");
  assert.throws(() => validateRecommendationRequest({ answers: { ...answers(), play_style: "PRO" } }), FinderValidationError);
  assert.throws(() => validateRecommendationRequest({ answers: { ...answers(), budget_vnd: 2.5 } }), FinderValidationError);
  assert.throws(() => validateRecommendationRequest({ answers: answers(), weights: {} }), FinderValidationError);
  assert.throws(() => validateRecommendationRequest({ answers: { skill_level: "BEGINNER" } }), FinderValidationError);
});

test("band boundaries are deterministic", () => {
  assert.equal(bandOf.weight(225), "LIGHT"); assert.equal(bandOf.weight(225.01), "MEDIUM"); assert.equal(bandOf.weight(235), "MEDIUM"); assert.equal(bandOf.weight(235.01), "HEAVY");
  assert.equal(bandOf.face(188), "STANDARD"); assert.equal(bandOf.face(200), "WIDE");
  assert.equal(bandOf.length(410), "COMPACT"); assert.equal(bandOf.length(415), "LONG");
  assert.equal(bandOf.handle(135), "SHORT"); assert.equal(bandOf.handle(140), "LONG");
});

test("average has precedence over range and range midpoint is not fabricated as average", () => {
  assert.deepEqual(representativeWeight({ average_weight_g: 232, static_weight_min_g: 220, static_weight_max_g: 240 }), {
    value: 232, semantics: "AVERAGE", fields: ["average_weight_g"],
  });
  assert.deepEqual(representativeWeight({ average_weight_g: null, static_weight_min_g: 220, static_weight_max_g: 240 }), {
    value: 230, semantics: "RANGE_MIDPOINT", fields: ["static_weight_min_g", "static_weight_max_g"],
  });
  assert.equal(representativeWeight({}).value, null);
});

test("preference precedence prevents duplicate scoring for the same criterion", () => {
  const result = resolvePreferences(answers({ skill_level: "BEGINNER", play_style: "POWER", sport_background: "TENNIS", primary_priority: "REACH" }));
  assert.equal(Object.keys(result.preferences).filter((key) => key === "length_fit").length, 1);
  assert.equal(result.preferences.length_fit.desired, "LONG");
  assert.ok(result.suppressed_rule_ids.length >= 1);
});

test("scores are finite, bounded and do not treat NULL as zero", () => {
  const full = scoreCandidate(candidate(), answers({ primary_priority: "REACH" }));
  assert.ok(Number.isFinite(full.score)); assert.ok(full.score >= 0 && full.score <= 100);
  const missing = scoreCandidate(candidate({ handle_length_mm: null }), answers({ primary_priority: "REACH" }));
  assert.equal(missing.breakdown.find((item) => item.criterion === "handle_fit").score, null);
  assert.ok(missing.scoring_coverage < full.scoring_coverage);
});

test("coverage gate handles below and above 65 percent", () => {
  const baseCandidate = candidate();
  const below = scoreCandidate(candidate({ paddle_length_mm: null, handle_length_mm: null }), answers({ primary_priority: "REACH" }));
  assert.equal(below.passes_coverage, false);
  const exact = scoreCandidate(baseCandidate, answers({ primary_priority: "REACH" }));
  assert.equal(exact.passes_coverage, true);
  assert.equal(exact.scoring_coverage, 1);
  const partial = scoreCandidate(candidate({ handle_length_mm: null }), answers({ primary_priority: "REACH", skill_level: "BEGINNER" }));
  assert.equal(partial.passes_coverage, true);
  assert.ok(partial.scoring_coverage > 0.65);
});

test("missing criterion cannot increase score", () => {
  const input = answers({ primary_priority: "REACH" });
  const full = scoreCandidate(candidate({ paddle_length_mm: 406, handle_length_mm: 133 }), input);
  const missing = scoreCandidate(candidate({ paddle_length_mm: 406, handle_length_mm: null }), input);
  assert.ok(missing.score <= full.score);
});

test("a populated field without VERIFIED field support is unevaluable", () => {
  const result = scoreCandidate(candidate({}, ["average_weight_g"]), answers({ primary_priority: "REACH" }));
  assert.equal(result.breakdown.find((item) => item.criterion === "length_fit").evaluable, false);
});

test("Radar and material changes do not affect score", () => {
  const input = answers({ primary_priority: "REACH" });
  const first = scoreCandidate(candidate({ power_score: null, face_material: "A" }), input);
  const second = scoreCandidate(candidate({ power_score: 90, face_material: "B", core_thickness_mm: 14 }), input);
  assert.equal(first.score_raw, second.score_raw);
  assert.deepEqual(first.breakdown, second.breakdown);
});

test("no preferences produces an explicit non-rankable result", () => {
  const result = scoreCandidate(candidate(), answers({ skill_level: "UNSURE", play_style: "UNSURE", primary_priority: "UNSURE", weight_preference: "NO_PREFERENCE" }));
  assert.equal(result.no_preferences, true); assert.equal(result.score, null); assert.equal(result.scoring_coverage, 0);
});

test("ranking uses score, coverage, evidence, price and product id but not stock", () => {
  const row = (id, score, coverage, evidence, price, stock) => ({ product_id: id, price, total_stock: stock, suitability: { score_raw: score, scoring_coverage: coverage }, quality: { technical_evidence_coverage: evidence } });
  const rows = [row(21, 80, 1, 100, 7_890_000, 99), row(20, 80, 1, 100, 7_890_000, 1), row(7, 80, 1, 100, 3_590_000, 1)];
  rows.sort(compareRanked);
  assert.deepEqual(rows.map((item) => item.product_id), [7, 20, 21]);
});
