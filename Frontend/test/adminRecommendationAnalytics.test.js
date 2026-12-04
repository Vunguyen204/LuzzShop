import test from "node:test";
import assert from "node:assert/strict";
import { productPage, quickFilters, trendAxis, validateFilters } from "../src/pages/adminRecommendationAnalyticsPage/viewModel.js";

test("quick ranges use Vietnam dates and validation respects 366 inclusive days", () => {
  const now = Date.parse("2026-12-03T18:00:00Z");
  assert.deepEqual(quickFilters(7, now), { from: "2026-11-28", to: "2026-12-04", source: "ALL" });
  assert.equal(validateFilters({ from: "2024-01-01", to: "2024-12-31" }), "");
  assert.ok(validateFilters({ from: "2024-01-01", to: "2025-01-01" }));
  assert.ok(validateFilters({ from: "2024-02-01", to: "2024-01-01" }));
});

test("products preserve API order by default and filter before sorting and paging", () => {
  const rows = Array.from({ length: 23 }, (_, i) => ({ product_id: i, product_name: `Vợt ${i}`, clicks: i, impressions: 23 - i, ctr: i / 30 }));
  assert.equal(productPage(rows, "", "default", 2).items[0].product_id, 10);
  assert.equal(productPage(rows, "vỢt", "ctr", 1).items[0].product_id, 22);
  assert.equal(productPage(rows, "Vợt 2", "clicks", 6).total, 4);
  assert.equal(productPage(rows, "Vợt 2", "impressions", 6).current, 1);
  assert.equal(rows[0].product_id, 0);
});

test("axis handles zero and covers the maximum without modifying values", () => {
  assert.deepEqual(trendAxis([{ started: 0, completed: 0, empty: 0 }]), { top: 1, ticks: [1, 0] });
  assert.deepEqual(trendAxis([{ started: 21, completed: 2, empty: 1 }]), { top: 24, ticks: [24, 18, 12, 6, 0] });
});
