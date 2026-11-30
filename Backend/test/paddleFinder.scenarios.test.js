const { test, after, afterEach } = require("node:test");
const assert = require("node:assert/strict");
require("dotenv").config({ quiet: true });
const repository = require("../repositories/paddleFinderRepository");
const { recommend } = require("../services/paddleFinderService");
const { scoreCandidate } = require("../services/paddleScoringService");

const originalSnapshot = repository.findCandidateSnapshot;
afterEach(() => { repository.findCandidateSnapshot = originalSnapshot; });
after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  await require("../config/db").promise().end();
});

const facts = {
  7: { average_weight_g: null, static_weight_min_g: 226.8, static_weight_max_g: 232.47, paddle_width_mm: 189.99, paddle_length_mm: 417.83, handle_length_mm: 144.78 },
  18: { average_weight_g: 232.47, static_weight_min_g: null, static_weight_max_g: null, paddle_width_mm: 203.2, paddle_length_mm: 406.4, handle_length_mm: 133.35 },
  20: { average_weight_g: 229.63, static_weight_min_g: null, static_weight_max_g: null, paddle_width_mm: 190.5, paddle_length_mm: 419.1, handle_length_mm: 139.7 },
  21: { average_weight_g: 229.63, static_weight_min_g: null, static_weight_max_g: null, paddle_width_mm: 190.5, paddle_length_mm: 419.1, handle_length_mm: 139.7 },
};

const makeCandidate = (id, overrides = {}) => {
  const spec = {
    paddle_spec_id: id, product_id: id, verification_status: "VERIFIED", reviewed_by_user_id: 1,
    reviewed_at: "2026-11-25T00:00:00Z", core_thickness_mm: 16, face_material: "fixture",
    grip_circumference_mm: 105, paddle_shape: "ELONGATED", swing_weight: null,
    power_score: null, control_score: null, spin_score: null, forgiveness_score: null,
    maneuverability_score: null, comfort_score: null, rubric_version: "v1.1", score_rationale: null,
    ...facts[id], ...(overrides.spec || {}),
  };
  const supported = Object.entries(spec).filter(([key, value]) => value != null && !["paddle_spec_id", "product_id", "verification_status", "reviewed_by_user_id", "reviewed_at", "rubric_version"].includes(key)).map(([key]) => key);
  return {
    product: { product_id: id, product_name: `Fixture ${id}`, slug: `fixture-${id}`, sku: `F-${id}`, price: id === 7 ? 3_590_000 : 7_890_000, product_status: 1, total_stock: 10, category_slug: "vot-pickleball" },
    spec,
    sources: [{ paddle_spec_source_id: id, verification_status: "VERIFIED", supported_fields: supported, source_title: "Fixture", source_locator: "https://example.invalid" }],
    variants: [{ variant_id: id, product_id: id, stock: 10, status: 1 }],
  };
};

const input = (overrides = {}) => ({ answers: {
  skill_level: "BEGINNER", play_style: "CONTROL", sport_background: "NONE",
  primary_priority: "FORGIVENESS", weight_preference: "MEDIUM", budget_vnd: 8_000_000,
  ...overrides,
}, top_k: 5 });

test("S10 excludes an otherwise eligible out-of-stock paddle before scoring", async () => {
  const rows = [7, 18, 20, 21].map((id) => makeCandidate(id));
  rows[1].variants[0].stock = 0; rows[1].product.total_stock = 0;
  repository.findCandidateSnapshot = async () => rows;
  const result = await recommend(input());
  assert.deepEqual(result.results.map((item) => item.product_id), [7, 20, 21]);
  assert.equal(result.candidate_summary.excluded_by_reason.OUT_OF_STOCK, 1);
});

test("S11 excludes DRAFT before scoring", async () => {
  const rows = [7, 18, 20, 21].map((id) => makeCandidate(id));
  rows[2].spec.verification_status = "DRAFT";
  repository.findCandidateSnapshot = async () => rows;
  const result = await recommend(input({ skill_level: "ADVANCED", play_style: "POWER", sport_background: "TENNIS", primary_priority: "REACH" }));
  assert.deepEqual(result.results.map((item) => item.product_id), [7, 21, 18]);
  assert.equal(result.candidate_summary.excluded_by_reason.NOT_VERIFIED, 1);
});

test("S12 excludes a Finder-eligible candidate below scoring coverage", async () => {
  const row = makeCandidate(18, { spec: { ...facts[18], paddle_width_mm: null, handle_length_mm: null } });
  repository.findCandidateSnapshot = async () => [row];
  const result = await recommend(input());
  assert.equal(result.results.length, 0);
  assert.equal(result.candidate_summary.excluded_by_reason.INSUFFICIENT_SCORING_COVERAGE, 1);
});

test("S13 identical facts remain tied and use product ID, not stock", async () => {
  const rows = [makeCandidate(20), makeCandidate(21)];
  rows[1].variants[0].stock = 999; rows[1].product.total_stock = 999;
  repository.findCandidateSnapshot = async () => rows;
  const result = await recommend(input({ skill_level: "ADVANCED", play_style: "POWER", sport_background: "TENNIS", primary_priority: "REACH" }));
  assert.equal(result.results[0].suitability.score_raw, result.results[1].suitability.score_raw);
  assert.deepEqual(result.results.map((item) => item.product_id), [20, 21]);
});

test("S14 average takes precedence over an evidenced range without double counting", () => {
  const row = makeCandidate(20, { spec: { ...facts[20], static_weight_min_g: 220, static_weight_max_g: 235 } });
  row.sources[0].supported_fields.push("static_weight_min_g", "static_weight_max_g");
  const result = scoreCandidate(row, input().answers);
  const weight = result.breakdown.find((item) => item.criterion === "weight_fit");
  assert.equal(weight.facts[0].semantics, "AVERAGE");
  assert.equal(result.breakdown.filter((item) => item.criterion === "weight_fit").length, 1);
});

test("S15 Radar NULL or populated does not alter score", () => {
  const row = makeCandidate(20);
  const before = scoreCandidate(row, input().answers);
  row.spec.power_score = 90; row.spec.control_score = 10;
  const after = scoreCandidate(row, input().answers);
  assert.equal(before.score_raw, after.score_raw);
});

test("empty results distinguish absent preferences from hard-filter exclusions", async () => {
  const inactive = makeCandidate(18);
  inactive.product.product_status = 0;
  repository.findCandidateSnapshot = async () => [makeCandidate(7), inactive];
  const neutral = input({
    skill_level: "UNSURE", play_style: "BALANCED",
    primary_priority: "BALANCED", weight_preference: "NO_PREFERENCE",
  });
  const unspecified = await recommend(neutral);
  assert.equal(unspecified.results.length, 0);
  assert.equal(unspecified.empty_result.code, "INSUFFICIENT_PREFERENCES");
  assert.deepEqual(unspecified.empty_result.reasons, { INSUFFICIENT_PREFERENCES: 1, NOT_SALEABLE: 1 });
  assert.match(unspecified.empty_result.message, /chọn ít nhất một ưu tiên cụ thể/i);

  const unaffordable = await recommend(input({ budget_vnd: 1 }));
  assert.equal(unaffordable.results.length, 0);
  assert.equal(unaffordable.empty_result.code, "NO_CANDIDATE");
  assert.equal(unaffordable.empty_result.reasons.OVER_BUDGET, 1);
  assert.match(unaffordable.empty_result.message, /còn hàng/i);
  const both = await recommend({ ...neutral, answers: { ...neutral.answers, budget_vnd: 1 } });
  assert.equal(both.empty_result.code, "NO_CANDIDATE");
});
