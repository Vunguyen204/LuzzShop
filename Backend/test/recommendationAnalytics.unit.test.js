const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { createRecommendationAnalyticsService } = require("../services/recommendationAnalyticsService");
const { validatePublicEvent, validateAdminQuery, AnalyticsValidationError } = require("../validators/recommendationAnalyticsValidator");

const id = () => crypto.randomUUID();
test("public events are strict and never accept client rank or completion", () => {
  const run_id = id(), recommendation_id = id(), click_event_id = id();
  assert.equal(validatePublicEvent({ event_type: "RECOMMENDATION_STARTED", run_id, recommendation_id }).source, "FINDER");
  assert.throws(() => validatePublicEvent({ event_type: "RECOMMENDATION_COMPLETED", run_id }), AnalyticsValidationError);
  assert.throws(() => validatePublicEvent({ event_type: "RECOMMENDATION_PRODUCT_CLICKED", run_id, click_event_id, product_id: 7, rank: 1 }), AnalyticsValidationError);
  assert.equal(validatePublicEvent({ event_type: "RECOMMENDATION_PRODUCT_CLICKED", run_id, click_event_id, product_id: 7 }).product_id, 7);
});

test("admin range defaults, filters and bounds are validated", () => {
  const now = new Date("2026-11-28T00:00:00.000Z");
  const range = validateAdminQuery({ source: "FINDER" }, now);
  assert.equal(range.source, "FINDER"); assert.equal((range.to - range.from) / 86_400_000, 30);
  assert.throws(() => validateAdminQuery({ from: "2020-01-01", to: "2026-01-01" }, now), AnalyticsValidationError);
  assert.throws(() => validateAdminQuery({ source: "WEB" }, now), AnalyticsValidationError);
});

test("deduplication and conflict behavior are explicit", async () => {
  const run = { run_id: id(), recommendation_id: id(), source: "FINDER" }; let exists = false;
  const repository = {
    startRun: async () => ({ inserted: !exists, row: (exists = true, { ...run, status: "STARTED" }) }),
    completeRun: async () => ({ state: "DUPLICATE", status: "COMPLETED" }),
    recordClick: async () => ({ state: "DUPLICATE", rank: 1 }),
  };
  const service = createRecommendationAnalyticsService({ repository });
  assert.equal((await service.start(run)).recorded, true);
  assert.equal((await service.start(run)).duplicate, true);
  assert.equal((await service.complete(run)).duplicate, true);
  assert.equal((await service.click({ run_id: run.run_id, click_event_id: id(), product_id: 7 })).duplicate, true);
});

test("metrics use documented denominators and synthetic expected counts", async () => {
  const runs = [
    { run_id: "a", status: "COMPLETED", skill_level: "BEGINNER", play_style: "CONTROL", sport_background: "NONE", primary_priority: "FORGIVENESS", weight_preference: "LIGHTER", budget_vnd: 3_000_000 },
    { run_id: "b", status: "EMPTY", skill_level: "BEGINNER", play_style: "POWER", sport_background: "TENNIS", primary_priority: "REACH", weight_preference: "MEDIUM", budget_vnd: 5_000_000 },
    { run_id: "c", status: "STARTED", skill_level: null, budget_vnd: null },
  ].map((run) => ({ ...run, started_day: "1970-01-01" }));
  const repository = { metrics: async () => ({ runs, results: [{ run_id: "a", product_id: 7, result_rank: 1 }, { run_id: "a", product_id: 18, result_rank: 2 }], clicks: [{ run_id: "a", product_id: 7, result_rank: 1 }] }) };
  const report = await createRecommendationAnalyticsService({ repository }).report({ from: new Date(0), to: new Date(1000), source: null });
  assert.deepEqual(report.totals, { started: 3, completed: 1, empty: 1, finished: 2, clicked_runs: 1 });
  assert.deepEqual(report.daily_series, [{ date: "1970-01-01", started: 3, completed: 1, empty: 1 }]);
  assert.deepEqual(report.rates, { completion_rate: 0.6667, empty_rate: 0.5, click_through_rate: 1 });
  assert.equal(report.top_products[0].product_id, 7); assert.equal(report.top_products[0].ctr, 1);
  assert.deepEqual(report.demand_distribution.skill_level[0], { value: "BEGINNER", count: 2 });
});

test("empty metrics return zeros instead of NaN", async () => {
  const repository = { metrics: async () => ({ runs: [], results: [], clicks: [] }) };
  const report = await createRecommendationAnalyticsService({ repository }).report({ from: new Date(0), to: new Date(1000), source: null });
  assert.deepEqual(report.rates, { completion_rate: 0, empty_rate: 0, click_through_rate: 0 });
  assert.deepEqual(report.daily_series, [{ date: "1970-01-01", started: 0, completed: 0, empty: 0 }]);
});

test("Vietnam midnight, exclusive end and missing days use the filtered cohort", async () => {
  const range = validateAdminQuery({ from: "2026-11-28T16:59:59.999Z", to: "2026-11-30T17:00:00.000Z", source: "CHATBOT" });
  const repository = { metrics: async (query) => {
    assert.deepEqual(query, range);
    return { runs: [{ started_day: "2026-11-29", status: "EMPTY" }], results: [], clicks: [] };
  } };
  const report = await createRecommendationAnalyticsService({ repository }).report(range);
  assert.equal(report.daily_timezone, "Asia/Ho_Chi_Minh");
  assert.deepEqual(report.daily_series, [
    { date: "2026-11-28", started: 0, completed: 0, empty: 0 },
    { date: "2026-11-29", started: 1, completed: 0, empty: 1 },
    { date: "2026-11-30", started: 0, completed: 0, empty: 0 },
  ]);
});

test("safe analytics failure never fails the caller", async () => {
  const warnings = [];
  const repository = { startRun: async () => { throw new Error("database unavailable"); }, completeRun: async () => { throw new Error("database unavailable"); } };
  const service = createRecommendationAnalyticsService({ repository, logger: { warn: (...args) => warnings.push(args) } });
  assert.equal(await service.safeStart({}), null); assert.equal(await service.safeComplete({}), null); assert.equal(warnings.length, 2);
});
