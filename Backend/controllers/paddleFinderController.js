const service = require("../services/paddleFinderService");
const { FinderValidationError, validateRecommendationRequest } = require("../validators/paddleFinderValidator");

const recommendations = async (req, res) => {
  try {
    const input = validateRecommendationRequest(req.body);
    res.json(await service.recommend(input));
  } catch (error) {
    if (error instanceof FinderValidationError) {
      return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: error.message, details: error.details } });
    }
    console.error("Paddle Finder error:", error.message);
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Không thể xử lý tư vấn lúc này" } });
  }
};

module.exports = { recommendations };
