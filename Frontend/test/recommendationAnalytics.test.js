import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  clickedEvent, createFinderJourney, dateRangeQuery, distributionPercent,
  formatAnalyticsPercent, nextFinderRun, startedEvent,
} from "../src/config/recommendationAnalytics.js";

test("new journey, rerun and retry identifiers have deterministic semantics", () => {
  const journey = createFinderJourney(); const retry = journey; const rerun = nextFinderRun(journey);
  assert.equal(retry.run_id, journey.run_id);
  assert.equal(rerun.recommendation_id, journey.recommendation_id);
  assert.notEqual(rerun.run_id, journey.run_id);
  assert.deepEqual(startedEvent(journey), { event_type: "RECOMMENDATION_STARTED", recommendation_id: journey.recommendation_id, run_id: journey.run_id });
});

test("click payload never contains client rank, score or algorithm version", () => {
  const tracking = createFinderJourney(); const payload = clickedEvent(tracking, 7, "11111111-1111-4111-8111-111111111111");
  assert.deepEqual(payload, { event_type: "RECOMMENDATION_PRODUCT_CLICKED", run_id: tracking.run_id, click_event_id: "11111111-1111-4111-8111-111111111111", product_id: 7 });
  assert.equal("rank" in payload, false); assert.equal("score" in payload, false); assert.equal("algorithm_version" in payload, false);
});

test("date filters use an exclusive next-day end and percentages are safe", () => {
  const query = dateRangeQuery({ from: "2026-11-01", to: "2026-11-29", source: "FINDER" });
  assert.equal(query.from, "2026-10-31T17:00:00.000Z");
  assert.equal(query.to, "2026-11-29T17:00:00.000Z");
  assert.equal(query.source, "FINDER"); assert.equal(distributionPercent(1, 4), 25); assert.equal(distributionPercent(0, 0), 0); assert.equal(formatAnalyticsPercent(0.125), "12,5%");
});

test("tracking is action-driven, fail-open and Advisor does not emit analytics", () => {
  const finder = fs.readFileSync(new URL("../src/pages/paddleFinderPage/index.jsx", import.meta.url), "utf8");
  const chatbot = fs.readFileSync(new URL("../src/components/chatbotWidget/index.jsx", import.meta.url), "utf8");
  const advisor = fs.readFileSync(new URL("../src/components/finderAdvisor/index.jsx", import.meta.url), "utf8");
  assert.match(finder, /trackRecommendationEvent\(startedEvent/); assert.match(finder, /\.catch\(\(\) => undefined\)/);
  assert.match(chatbot, /clickedEvent\(analytics, productId/); assert.match(chatbot, /\.catch\(\(\) => undefined\)/);
  assert.equal(advisor.includes("trackRecommendationEvent"), false);
});

test("dashboard binds the daily series to three labeled bars and handles empty data", () => {
  const dashboard = fs.readFileSync(new URL("../src/pages/adminRecommendationAnalyticsPage/index.jsx", import.meta.url), "utf8");
  assert.match(dashboard, /Tỷ lệ nhấp đề xuất/); assert.match(dashboard, /không phải tỷ lệ mua hàng/);
  assert.match(dashboard, /days=\{data\?\.daily_series\}/);
  for (const metric of ["started", "completed", "empty"]) assert.match(dashboard, new RegExp(`\\["${metric}",`));
  assert.match(dashboard, /if \(!hasRuns\)/);
  assert.match(dashboard, /Đang tổng hợp dữ liệu tư vấn/); assert.match(dashboard, /Không tải được thống kê/); assert.match(dashboard, /Chưa có lượt tư vấn/);
});
