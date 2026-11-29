const crypto = require("node:crypto");
const { validateRecommendationRequest } = require("./paddleFinderValidator");

class AnalyticsValidationError extends Error {
  constructor(message, details = []) { super(message); this.name = "AnalyticsValidationError"; this.status = 400; this.details = details; }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const uuid = (value, field) => {
  if (typeof value !== "string" || !UUID.test(value)) throw new AnalyticsValidationError(`${field} không hợp lệ`, [field]);
  return value;
};
const strictObject = (body, allowed) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new AnalyticsValidationError("Payload analytics không hợp lệ");
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length) throw new AnalyticsValidationError("Payload có trường không được hỗ trợ", unknown);
};

const validateTracking = (value, source = "FINDER") => {
  strictObject(value, ["recommendation_id", "run_id"]);
  return { recommendation_id: uuid(value.recommendation_id, "recommendation_id"), run_id: uuid(value.run_id, "run_id"), source };
};

const validatePublicEvent = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new AnalyticsValidationError("Payload analytics không hợp lệ");
  if (body.event_type === "RECOMMENDATION_STARTED") {
    strictObject(body, ["event_type", "recommendation_id", "run_id"]);
    return { event_type: body.event_type, ...validateTracking({ recommendation_id: body.recommendation_id, run_id: body.run_id }, "FINDER") };
  }
  if (body.event_type === "RECOMMENDATION_PRODUCT_CLICKED") {
    strictObject(body, ["event_type", "run_id", "click_event_id", "product_id"]);
    if (!Number.isInteger(body.product_id) || body.product_id < 1) throw new AnalyticsValidationError("product_id không hợp lệ", ["product_id"]);
    return { event_type: body.event_type, run_id: uuid(body.run_id, "run_id"), click_event_id: uuid(body.click_event_id, "click_event_id"), product_id: body.product_id };
  }
  throw new AnalyticsValidationError("event_type không được client hỗ trợ");
};

const validateRecommendationWithTracking = (body) => {
  strictObject(body, ["answers", "top_k", "tracking"]);
  const request = { answers: body.answers };
  if (Object.prototype.hasOwnProperty.call(body, "top_k")) request.top_k = body.top_k;
  const recommendation = validateRecommendationRequest(request);
  return { ...recommendation, tracking: body.tracking == null ? null : validateTracking(body.tracking, "FINDER") };
};

const validateAdminQuery = (query, now = new Date()) => {
  const allowed = ["from", "to", "source"];
  const unknown = Object.keys(query || {}).filter((key) => !allowed.includes(key));
  if (unknown.length) throw new AnalyticsValidationError("Query có trường không được hỗ trợ", unknown);
  const to = query.to ? new Date(query.to) : now;
  const from = query.from ? new Date(query.from) : new Date(to.getTime() - 30 * 86_400_000);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from >= to) throw new AnalyticsValidationError("Khoảng thời gian không hợp lệ");
  if (to.getTime() - from.getTime() > 366 * 86_400_000) throw new AnalyticsValidationError("Khoảng thời gian tối đa là 366 ngày");
  const source = query.source || null;
  if (source && !["FINDER", "CHATBOT"].includes(source)) throw new AnalyticsValidationError("source không hợp lệ");
  return { from, to, source };
};

module.exports = { AnalyticsValidationError, validatePublicEvent, validateRecommendationWithTracking, validateAdminQuery, validateTracking, createAnonymousId: () => crypto.randomUUID() };
