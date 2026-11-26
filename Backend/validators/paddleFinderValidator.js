const { CONFIG, ENUMS } = require("../config/paddleFinderRules");

class FinderValidationError extends Error {
  constructor(message, details = []) { super(message); this.name = "FinderValidationError"; this.status = 400; this.details = details; }
}

const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

const validateRecommendationRequest = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new FinderValidationError("Dữ liệu tư vấn không hợp lệ");
  const unknownRoot = Object.keys(body).filter((key) => !["answers", "top_k"].includes(key));
  if (unknownRoot.length) throw new FinderValidationError("Payload có trường không được hỗ trợ", unknownRoot);
  const answers = body.answers;
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) throw new FinderValidationError("answers là bắt buộc");
  const allowed = [...Object.keys(ENUMS), "budget_vnd"];
  const unknownAnswers = Object.keys(answers).filter((key) => !allowed.includes(key));
  if (unknownAnswers.length) throw new FinderValidationError("answers có trường không được hỗ trợ", unknownAnswers);

  const required = ["skill_level", "play_style", "primary_priority", "budget_vnd"];
  const missing = required.filter((field) => !own(answers, field));
  if (missing.length) throw new FinderValidationError("Thiếu câu trả lời bắt buộc", missing);

  const normalized = {
    sport_background: "NONE",
    weight_preference: "NO_PREFERENCE",
  };
  for (const [field, values] of Object.entries(ENUMS)) {
    if (!own(answers, field)) continue;
    if (!values.includes(answers[field])) throw new FinderValidationError(`${field} không hợp lệ`, [{ field, allowed: values }]);
    normalized[field] = answers[field];
  }
  const budget = answers.budget_vnd;
  if (!Number.isInteger(budget) || budget < CONFIG.budget.min || budget > CONFIG.budget.max) {
    throw new FinderValidationError("budget_vnd phải là số nguyên VND trong phạm vi hỗ trợ", [{ field: "budget_vnd" }]);
  }
  normalized.budget_vnd = budget;
  const topK = own(body, "top_k") ? body.top_k : CONFIG.topK.default;
  if (!Number.isInteger(topK) || topK < CONFIG.topK.min || topK > CONFIG.topK.max) {
    throw new FinderValidationError("top_k không hợp lệ", [{ field: "top_k", min: CONFIG.topK.min, max: CONFIG.topK.max }]);
  }
  return { answers: normalized, top_k: topK };
};

module.exports = { FinderValidationError, validateRecommendationRequest };
