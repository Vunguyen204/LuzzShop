const { clientIp, createRateWindow } = require("./rateWindow");
const publicQuota = createRateWindow({ limit: 60 });
const startQuota = createRateWindow({ limit: 20 });
const adminQuota = createRateWindow({ limit: 30 });
const analyticsPublicRateLimit = (req, res, next) => {
  const length = Number(req.get("content-length") || 0);
  if (length > 4_096 || Buffer.byteLength(JSON.stringify(req.body ?? {})) > 4_096) return res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Payload analytics quá lớn" } });
  const key = clientIp(req);
  if (!publicQuota.take(key) || (req.body?.event_type === "RECOMMENDATION_STARTED" && !startQuota.take(key))) return res.status(429).json({ error: { code: "RATE_LIMITED", message: "Bạn gửi quá nhiều sự kiện analytics" } });
  next();
};
const analyticsAdminRateLimit = (req, res, next) => {
  const key = String(req.user?.user_id || clientIp(req));
  if (!adminQuota.take(key)) return res.status(429).json({ error: { code: "RATE_LIMITED", message: "Bạn truy vấn analytics quá nhanh" } });
  next();
};
const analyticsAdminBodyLimit = (req, res, next) => {
  if (Object.keys(req.query || {}).length > 3) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Query analytics không hợp lệ" } });
  next();
};
const resetRecommendationAnalyticsLimitsForTests = () => { publicQuota.clear(); startQuota.clear(); adminQuota.clear(); };
module.exports = { analyticsPublicRateLimit, analyticsAdminRateLimit, analyticsAdminBodyLimit, resetRecommendationAnalyticsLimitsForTests };
