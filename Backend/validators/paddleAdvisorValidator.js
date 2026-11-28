const { validateRecommendationRequest, FinderValidationError } = require("./paddleFinderValidator");
const { isContextFingerprint } = require("../services/paddleContextFingerprintService");

class AdvisorValidationError extends Error {
  constructor(message, details = []) { super(message); this.name = "AdvisorValidationError"; this.details = details; }
}

const validateAdvisorRequest = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new AdvisorValidationError("Payload không hợp lệ");
  const allowed = new Set(["question", "answers", "top_k", "context_fingerprint", "history"]);
  const unknown = Object.keys(body).filter((key) => !allowed.has(key));
  if (unknown.length) throw new AdvisorValidationError("Payload có trường không được hỗ trợ", unknown);
  if (Object.hasOwn(body, "history") && (!Array.isArray(body.history) || body.history.length > 0)) {
    throw new AdvisorValidationError("AI Advisor v1.0 chưa hỗ trợ lịch sử hội thoại", [{ field: "history", reason: "ONE_SHOT_ONLY" }]);
  }
  if (typeof body.question !== "string" || !body.question.trim() || [...body.question.trim()].length > 500) {
    throw new AdvisorValidationError("Câu hỏi phải có từ 1 đến 500 ký tự", [{ field: "question" }]);
  }
  if (!isContextFingerprint(body.context_fingerprint)) {
    throw new AdvisorValidationError("Context fingerprint không hợp lệ", [{ field: "context_fingerprint" }]);
  }
  let recommendation;
  try { recommendation = validateRecommendationRequest({ answers: body.answers, top_k: body.top_k }); }
  catch (error) {
    if (error instanceof FinderValidationError) throw new AdvisorValidationError(error.message, error.details);
    throw error;
  }
  return { question: body.question.trim(), context_fingerprint: body.context_fingerprint, ...recommendation };
};

module.exports = { AdvisorValidationError, validateAdvisorRequest };
