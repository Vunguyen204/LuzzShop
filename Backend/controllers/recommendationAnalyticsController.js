const { recommendationAnalyticsService } = require("../services/recommendationAnalyticsService");
const { AnalyticsValidationError, validatePublicEvent, validateAdminQuery } = require("../validators/recommendationAnalyticsValidator");
const { AnalyticsConflictError } = require("../services/recommendationAnalyticsService");

const respondError = (res, error) => {
  if (error instanceof AnalyticsValidationError || error instanceof AnalyticsConflictError) {
    return res.status(error.status || 400).json({ error: { code: error.code || "VALIDATION_ERROR", message: error.message, details: error.details } });
  }
  console.error("Recommendation analytics error:", error.message);
  return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Không thể xử lý analytics lúc này" } });
};

const createRecommendationAnalyticsController = (service = recommendationAnalyticsService) => ({
  event: async (req, res) => {
    try {
      const input = validatePublicEvent(req.body);
      const result = input.event_type === "RECOMMENDATION_STARTED" ? await service.start(input) : await service.click(input);
      return res.status(result.recorded ? 201 : 200).json(result);
    } catch (error) { return respondError(res, error); }
  },
  report: async (req, res) => {
    try { return res.json(await service.report(validateAdminQuery(req.query))); }
    catch (error) { return respondError(res, error); }
  },
});

const controller = createRecommendationAnalyticsController();
module.exports = { ...controller, createRecommendationAnalyticsController };
