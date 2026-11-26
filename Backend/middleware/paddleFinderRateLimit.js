const WINDOW_MS = 60_000;
const MAX_REQUESTS = 30;
const buckets = new Map();

const paddleFinderRateLimit = (req, res, next) => {
  const now = Date.now(); const key = req.ip || req.socket?.remoteAddress || "unknown"; const current = buckets.get(key);
  if (!current || current.resetAt <= now) { buckets.set(key, { count: 1, resetAt: now + WINDOW_MS }); return next(); }
  if (current.count >= MAX_REQUESTS) {
    res.set("Retry-After", String(Math.ceil((current.resetAt - now) / 1000)));
    return res.status(429).json({ error: { code: "RATE_LIMITED", message: "Bạn đã gửi quá nhiều yêu cầu tư vấn. Vui lòng thử lại sau." } });
  }
  current.count += 1; next();
};
const resetPaddleFinderRateLimitForTests = () => buckets.clear();
module.exports = { paddleFinderRateLimit, resetPaddleFinderRateLimitForTests };
