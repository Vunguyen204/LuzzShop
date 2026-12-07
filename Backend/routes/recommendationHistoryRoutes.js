const express = require("express");
const { authenticate } = require("../middleware/authMiddleware");
const { recommendationHistory, validId } = require("../services/recommendationHistoryService");
const finder = require("../services/paddleFinderService");
const { validateRecommendationRequest, FinderValidationError } = require("../validators/paddleFinderValidator");

const router = express.Router();
const buckets = new Map();
const rateLimited = (res) => res.status(429).json({
  code: "RATE_LIMITED", message: "Bạn đã gửi quá nhiều yêu cầu lịch sử tư vấn.",
});
const limitRequests = (req, res, next) => {
  const now = Date.now();
  const id = req.user.user_id;
  if (buckets.size >= 1000) {
    for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
  }
  const bucket = buckets.get(id);
  if (!bucket || bucket.until <= now) {
    if (!bucket && buckets.size >= 1000) return rateLimited(res);
    buckets.set(id, { until: now + 60_000, count: 1 });
    return next();
  }
  if (bucket.count >= 30) return rateLimited(res);
  bucket.count += 1;
  return next();
};
const invalid = (res) => res.status(400).json({ code: "VALIDATION_ERROR", message: "Tham số lịch sử tư vấn không hợp lệ." });
const missing = (res) => res.status(404).json({ code: "HISTORY_NOT_FOUND", message: "Không tìm thấy lượt tư vấn." });
const handle = (operation) => async (req, res) => {
  try {
    if (req.params.id && !validId(req.params.id)) return invalid(res);
    return await operation(req, res, req.user.user_id);
  } catch (error) {
    if (error instanceof FinderValidationError) return invalid(res);
    return res.status(500).json({ code: "HISTORY_UNAVAILABLE", message: "Không thể xử lý lịch sử tư vấn lúc này." });
  }
};

router.use(authenticate, (req, res, next) => {
  if (Number(req.user.role_id) !== 2) return res.status(403).json({ code: "CUSTOMER_REQUIRED" });
  next();
}, limitRequests);

router.get("/", handle(async (req, res, userId) => {
  const { page = "1", limit = "20", saved } = req.query;
  const integer = (value, max) => typeof value === "string" && /^[1-9]\d*$/.test(value) && Number(value) <= max;
  if (Object.keys(req.query).some((key) => !["page", "limit", "saved"].includes(key))
    || !integer(page, 1000) || !integer(limit, 50) || (saved !== undefined && saved !== "true")) return invalid(res);
  return res.json(await recommendationHistory.list(userId, { page: Number(page), limit: Number(limit), saved: saved === "true" }));
}));

router.get("/:id", handle(async (req, res, userId) => {
  const item = await recommendationHistory.detail(userId, req.params.id);
  if (!item) return missing(res);
  return res.json({ ...item, current_products: await recommendationHistory.currentProducts(item.snapshot) });
}));

router.put("/:id/saved", handle(async (req, res, userId) => {
  if (typeof req.body?.saved !== "boolean" || Object.keys(req.body).length !== 1) return invalid(res);
  const item = await recommendationHistory.save(userId, req.params.id, req.body.saved);
  return item ? res.json(item) : missing(res);
}));

router.delete("/:id", handle(async (req, res, userId) =>
  await recommendationHistory.remove(userId, req.params.id) ? res.sendStatus(204) : missing(res),
));

router.post("/:id/rerun", handle(async (req, res, userId) => {
  const key = req.get("idempotency-key");
  if (!validId(key) || Object.keys(req.body || {}).length) return invalid(res);
  const previous = await recommendationHistory.detail(userId, req.params.id);
  if (!previous) return missing(res);
  const { top_k, ...answers } = previous.criteria;
  const input = validateRecommendationRequest({ answers, top_k });
  const result = await finder.recommend(input);
  const historyId = await recommendationHistory.safeRecord(req.user, "FINDER", key, result, previous.history_id);
  return res.json({ ...result, history_id: historyId });
}));

module.exports = router;
