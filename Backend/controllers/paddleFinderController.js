const service = require("../services/paddleFinderService");
const { FinderValidationError } = require("../validators/paddleFinderValidator");
const { validateRecommendationWithTracking, AnalyticsValidationError } = require("../validators/recommendationAnalyticsValidator");
const { recommendationAnalyticsService } = require("../services/recommendationAnalyticsService");
const { randomUUID } = require("node:crypto");
const { recommendationHistory, validId } = require("../services/recommendationHistoryService");

const recommendations = async (req, res) => {
  try {
    const input = validateRecommendationWithTracking(req.body);
    const key = req.get("idempotency-key");
    if (key && !validId(key)) throw new FinderValidationError("Idempotency-Key phải là UUID");
    if (input.tracking) await recommendationAnalyticsService.safeStart(input.tracking);
    const response = await service.recommend({ answers: input.answers, top_k: input.top_k });
    if (input.tracking) {
      await recommendationAnalyticsService.safeComplete({
        ...input.tracking, answers: input.answers, top_k: input.top_k,
        algorithm_version: response.algorithm.version,
        results: response.results.map(({ product_id, rank }) => ({ product_id, rank })),
      });
      response.analytics = { recommendation_id: input.tracking.recommendation_id, run_id: input.tracking.run_id };
    }
    const historyId = await recommendationHistory.safeRecord(req.user, "FINDER", key || randomUUID(), response);
    if (historyId) response.history_id = historyId;
    res.json(response);
  } catch (error) {
    if (error instanceof FinderValidationError || error instanceof AnalyticsValidationError) {
      return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: error.message, details: error.details } });
    }
    console.error("Không thể xử lý yêu cầu Paddle Finder.");
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Không thể xử lý tư vấn lúc này" } });
  }
};

module.exports = { recommendations };
