const { validateAdvisorRequest, AdvisorValidationError } = require("../validators/paddleAdvisorValidator");
const { advisorService, AdvisorServiceError } = require("../services/paddleAdvisorService");

const createAdvisorHandler = (service = advisorService) => async (req, res) => {
  const startedAt = Date.now();
  try {
    const input = validateAdvisorRequest(req.body);
    const response = await service.advise(input, { startedAt });
    res.json(response);
  } catch (error) {
    if (error instanceof AdvisorValidationError) {
      return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: error.message, details: error.details } });
    }
    if (error instanceof AdvisorServiceError) {
      return res.status(error.status).json({ error: { code: error.code, message: error.message, details: error.details } });
    }
    console.error("Không thể xử lý yêu cầu Paddle Advisor.");
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Không thể xử lý giải thích lúc này" } });
  }
};

const advisor = createAdvisorHandler();

module.exports = { advisor, createAdvisorHandler };
