const INTENTS = new Set(["EXPLAIN_RANK", "COMPARE_ALLOWED", "EXPLAIN_FACT", "EXPLAIN_QUESTIONNAIRE", "STATE_LIMITATIONS", "OUT_OF_SCOPE"]);
const STATUSES = new Set(["OK", "REFUSED", "INSUFFICIENT_DATA"]);

class AdvisorOutputError extends Error {
  constructor(message) { super(message); this.name = "AdvisorOutputError"; this.code = "INVALID_PROVIDER_OUTPUT"; }
}

const parseOutput = (raw) => {
  if (typeof raw === "string") {
    try { return JSON.parse(raw); } catch { throw new AdvisorOutputError("Provider output không phải JSON hợp lệ"); }
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new AdvisorOutputError("Provider output rỗng hoặc sai kiểu");
  return raw;
};

const validateProviderOutput = (raw, catalog, { expectedIntent } = {}) => {
  const output = parseOutput(raw);
  const allowedKeys = new Set(["status", "intent", "claim_ids", "suggested_question_ids", "usage"]);
  if (Object.keys(output).some((key) => !allowedKeys.has(key))) throw new AdvisorOutputError("Provider output chứa trường không được phép");
  if (!STATUSES.has(output.status) || !INTENTS.has(output.intent)) throw new AdvisorOutputError("Provider output sai status hoặc intent");
  if (expectedIntent && output.status === "OK" && output.intent !== expectedIntent) throw new AdvisorOutputError("Intent không phù hợp câu hỏi");
  if (!Array.isArray(output.claim_ids) || output.claim_ids.length > 8) throw new AdvisorOutputError("Danh sách claim không hợp lệ");
  if (new Set(output.claim_ids).size !== output.claim_ids.length) throw new AdvisorOutputError("Claim bị trùng lặp");
  const allowedClaims = new Map(catalog.claims.map((claim) => [claim.id, claim]));
  const claims = output.claim_ids.map((id) => {
    if (typeof id !== "string" || !allowedClaims.has(id)) throw new AdvisorOutputError("Claim nằm ngoài context");
    return allowedClaims.get(id);
  });
  if (output.status === "OK" && !claims.length) throw new AdvisorOutputError("Câu trả lời không có claim phù hợp");
  const suggested = output.suggested_question_ids || [];
  if (!Array.isArray(suggested) || suggested.length > 3 || new Set(suggested).size !== suggested.length) throw new AdvisorOutputError("Suggested questions không hợp lệ");
  const allowedSuggested = new Map(catalog.suggested_questions.map((item) => [item.id, item]));
  const suggestedQuestions = suggested.map((id) => {
    if (!allowedSuggested.has(id)) throw new AdvisorOutputError("Suggested question nằm ngoài allow-list");
    return allowedSuggested.get(id);
  });
  const productIds = [...new Set(claims.map((claim) => claim.product_id).filter((id) => id !== null && id !== undefined))];
  if (productIds.some((id) => !catalog.allowed_product_ids.includes(id))) throw new AdvisorOutputError("Product nằm ngoài context");
  const evidenceIds = [...new Set(claims.flatMap((claim) => claim.evidence_ids || []))];
  if (evidenceIds.some((id) => !catalog.allowed_evidence_ids.includes(id))) throw new AdvisorOutputError("Evidence nằm ngoài context");
  if (output.intent === "COMPARE_ALLOWED" && catalog.allowed_product_ids.length > 1 && productIds.length < 2) {
    throw new AdvisorOutputError("So sánh không có claim cho ít nhất hai sản phẩm");
  }
  return { status: output.status, intent: output.intent, claims, suggestedQuestions, productIds, evidenceIds, usage: output.usage || null };
};

module.exports = { AdvisorOutputError, validateProviderOutput };
