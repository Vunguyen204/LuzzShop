const WINDOW_MS = 60_000; const MAX_PUBLIC = 60; const MAX_ADMIN = 30; const buckets = new Map(); const adminBuckets = new Map();
const analyticsPublicRateLimit = (req, res, next) => {
  const length = Number(req.get("content-length") || 0);
  if (length > 4_096) return res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Payload analytics quá lớn" } });
  const now = Date.now(); const key = req.ip || req.socket?.remoteAddress || "unknown"; const row = buckets.get(key);
  if (!row || row.resetAt <= now) { buckets.set(key, { count: 1, resetAt: now + WINDOW_MS }); return next(); }
  if (row.count >= MAX_PUBLIC) return res.status(429).json({ error: { code: "RATE_LIMITED", message: "Bạn gửi quá nhiều sự kiện analytics" } });
  row.count += 1; next();
};
const analyticsAdminRateLimit = (req, res, next) => {
  const now = Date.now(); const key = String(req.user?.user_id || req.ip || "unknown"); const row = adminBuckets.get(key);
  if (!row || row.resetAt <= now) { adminBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS }); return next(); }
  if (row.count >= MAX_ADMIN) return res.status(429).json({ error: { code: "RATE_LIMITED", message: "Bạn truy vấn analytics quá nhanh" } });
  row.count += 1; next();
};
const analyticsAdminBodyLimit = (req, res, next) => {
  if (Object.keys(req.query || {}).length > 3) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Query analytics không hợp lệ" } });
  next();
};
const resetRecommendationAnalyticsLimitsForTests = () => { buckets.clear(); adminBuckets.clear(); };
module.exports = { analyticsPublicRateLimit, analyticsAdminRateLimit, analyticsAdminBodyLimit, resetRecommendationAnalyticsLimitsForTests };
