const { createRecommendationAnalyticsRepository } = require("../repositories/recommendationAnalyticsRepository");

class AnalyticsConflictError extends Error {
  constructor(code, message, status = 409) { super(message); this.name = "AnalyticsConflictError"; this.code = code; this.status = status; }
}

const ratio = (numerator, denominator) => denominator ? Number((numerator / denominator).toFixed(4)) : 0;
const DAY_MS = 86_400_000;
const VIETNAM_OFFSET_MS = 7 * 3_600_000;

const dailySeries = (runs, { from, to }) => {
  const first = Math.floor((from.getTime() + VIETNAM_OFFSET_MS) / DAY_MS);
  const last = Math.floor((to.getTime() - 1 + VIETNAM_OFFSET_MS) / DAY_MS);
  const days = new Map();
  for (let day = first; day <= last; day += 1) {
    const date = new Date(day * DAY_MS).toISOString().slice(0, 10);
    days.set(date, { date, started: 0, completed: 0, empty: 0 });
  }
  for (const run of runs) {
    const day = days.get(run.started_day);
    day.started += 1;
    if (run.status === "COMPLETED") day.completed += 1;
    if (run.status === "EMPTY") day.empty += 1;
  }
  return [...days.values()];
};
const distribution = (runs, field) => Object.entries(runs.reduce((acc, row) => {
  const value = row[field]; if (value != null) acc[value] = (acc[value] || 0) + 1; return acc;
}, {})).map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
const budgetBand = (value) => {
  if (value == null) return null;
  const amount = Number(value); if (!Number.isFinite(amount)) return null;
  if (amount < 2_000_000) return "UNDER_2M"; if (amount < 4_000_000) return "2M_TO_UNDER_4M";
  if (amount < 6_000_000) return "4M_TO_UNDER_6M"; return "6M_AND_ABOVE";
};

const createRecommendationAnalyticsService = ({ repository = createRecommendationAnalyticsRepository(), logger = console } = {}) => ({
  async start(input) {
    const result = await repository.startRun(input);
    if (!result.row || result.row.recommendation_id !== input.recommendation_id || result.row.source !== input.source) {
      throw new AnalyticsConflictError("RUN_ID_CONFLICT", "run_id đã được dùng cho hành trình khác");
    }
    return { recorded: result.inserted, duplicate: !result.inserted, run_id: input.run_id };
  },
  async complete(input) {
    const result = await repository.completeRun(input);
    if (result.state === "MISSING") throw new AnalyticsConflictError("RUN_NOT_STARTED", "Lượt tư vấn chưa được ghi nhận bắt đầu");
    if (result.state === "CONFLICT") throw new AnalyticsConflictError("RUN_ID_CONFLICT", "Thông tin lượt tư vấn không khớp");
    return { recorded: result.state === "COMPLETED", duplicate: result.state === "DUPLICATE", status: result.status };
  },
  async click(input) {
    const result = await repository.recordClick(input);
    if (result.state === "NOT_IN_RESULT") throw new AnalyticsConflictError("PRODUCT_NOT_IN_RESULT", "Sản phẩm không thuộc kết quả tư vấn đã xác nhận", 400);
    if (result.state === "CONFLICT") throw new AnalyticsConflictError("CLICK_ID_CONFLICT", "click_event_id đã được dùng cho sự kiện khác");
    return { recorded: result.state === "RECORDED", duplicate: result.state === "DUPLICATE", product_id: input.product_id, rank: result.rank };
  },
  async safeStart(input) { try { return await this.start(input); } catch (error) { logger.warn("Recommendation analytics start skipped:", error.message); return null; } },
  async safeComplete(input) { try { return await this.complete(input); } catch (error) { logger.warn("Recommendation analytics completion skipped:", error.message); return null; } },
  async report(range) {
    const data = await repository.metrics(range); const started = data.runs.length;
    const completed = data.runs.filter((row) => row.status === "COMPLETED").length;
    const empty = data.runs.filter((row) => row.status === "EMPTY").length;
    const finished = completed + empty; const clickedRuns = new Set(data.clicks.map((row) => row.run_id)).size;
    const productMap = new Map();
    for (const item of data.results) { const row = productMap.get(item.product_id) || { product_id: item.product_id, product_name: item.product_name || null, impressions: 0, clicks: 0 }; row.impressions += 1; productMap.set(item.product_id, row); }
    for (const item of data.clicks) { const row = productMap.get(item.product_id); if (row) row.clicks += 1; }
    const topProducts = [...productMap.values()].map((row) => ({ ...row, ctr: ratio(row.clicks, row.impressions) })).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions || a.product_id - b.product_id);
    return {
      range: { from: range.from.toISOString(), to: range.to.toISOString(), source: range.source },
      totals: { started, completed, empty, finished, clicked_runs: clickedRuns },
      daily_timezone: "Asia/Ho_Chi_Minh",
      daily_series: dailySeries(data.runs, range),
      rates: { completion_rate: ratio(finished, started), empty_rate: ratio(empty, finished), click_through_rate: ratio(clickedRuns, completed) },
      demand_distribution: {
        skill_level: distribution(data.runs, "skill_level"), play_style: distribution(data.runs, "play_style"),
        sport_background: distribution(data.runs, "sport_background"), primary_priority: distribution(data.runs, "primary_priority"),
        weight_preference: distribution(data.runs, "weight_preference"),
        budget_band: Object.entries(data.runs.reduce((acc, row) => { const band = budgetBand(row.budget_vnd); if (band) acc[band] = (acc[band] || 0) + 1; return acc; }, {})).map(([value, count]) => ({ value, count })),
      },
      source_distribution: distribution(data.runs, "source"),
      top_products: topProducts,
    };
  },
});

const recommendationAnalyticsService = createRecommendationAnalyticsService();
module.exports = { AnalyticsConflictError, createRecommendationAnalyticsService, recommendationAnalyticsService };
