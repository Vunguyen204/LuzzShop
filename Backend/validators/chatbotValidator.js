const crypto = require("node:crypto");
const { validateRecommendationRequest } = require("./paddleFinderValidator");

class ChatbotValidationError extends Error {
  constructor(message, details = []) { super(message); this.name = "ChatbotValidationError"; this.code = "VALIDATION_ERROR"; this.status = 400; this.details = details; }
}

const isPlainObject = (value) => value && typeof value === "object" && !Array.isArray(value);
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const opaquePattern = /^[A-Za-z0-9_-]{20,100}$/;

const validatePageContext = (value) => {
  if (value === undefined || value === null) return { type: "NONE" };
  if (!isPlainObject(value)) throw new ChatbotValidationError("page_context không hợp lệ");
  const type = value.type || "NONE";
  if (!['NONE', 'PRODUCT', 'PADDLE_FINDER_RESULT'].includes(type)) throw new ChatbotValidationError("page_context.type không hợp lệ");
  const allowed = type === "NONE" ? ["type"] : type === "PRODUCT" ? ["type", "product_slug"] : ["type", "answers", "context_fingerprint"];
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length) throw new ChatbotValidationError("page_context có trường không được hỗ trợ", unknown);
  if (type === "PRODUCT" && (typeof value.product_slug !== "string" || !/^[a-z0-9-]{1,160}$/.test(value.product_slug))) {
    throw new ChatbotValidationError("product_slug không hợp lệ");
  }
  if (type === "PADDLE_FINDER_RESULT") {
    if (!isPlainObject(value.answers) || typeof value.context_fingerprint !== "string" || value.context_fingerprint.length > 200) {
      throw new ChatbotValidationError("Finder context không hợp lệ");
    }
    try { value.answers = validateRecommendationRequest({ answers: value.answers, top_k: 3 }).answers; }
    catch (error) { throw new ChatbotValidationError("Finder answers không hợp lệ", error.details || []); }
  }
  return { ...value, type };
};

const validateMessageRequest = (body) => {
  if (!isPlainObject(body)) throw new ChatbotValidationError("Payload chatbot không hợp lệ");
  const unknown = Object.keys(body).filter((key) => !["session_id", "message", "page_context", "client_message_id"].includes(key));
  if (unknown.length) throw new ChatbotValidationError("Payload có trường không được hỗ trợ", unknown);
  if (typeof body.message !== "string") throw new ChatbotValidationError("message là bắt buộc");
  const message = body.message.trim();
  if (!message || [...message].length > 500 || /<\/?[a-z][^>]*>/i.test(message)) throw new ChatbotValidationError("message phải có 1–500 ký tự và không chứa HTML");
  if (own(body, "session_id") && (typeof body.session_id !== "string" || !opaquePattern.test(body.session_id))) throw new ChatbotValidationError("session_id không hợp lệ");
  if (own(body, "client_message_id") && (typeof body.client_message_id !== "string" || !uuidPattern.test(body.client_message_id))) throw new ChatbotValidationError("client_message_id phải là UUID");
  return { session_id: body.session_id || null, message, page_context: validatePageContext(body.page_context), client_message_id: body.client_message_id || crypto.randomUUID() };
};

module.exports = { ChatbotValidationError, validateMessageRequest };
