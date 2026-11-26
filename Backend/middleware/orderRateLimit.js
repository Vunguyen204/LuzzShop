const WINDOW_MS = 60_000;
const MAX_REQUESTS = 30;
const buckets = new Map();

const orderRateLimit = (req, res, next) => {
  const now = Date.now();
  const key = req.ip || req.socket?.remoteAddress || "unknown";
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return next();
  }
  if (current.count >= MAX_REQUESTS) {
    res.set("Retry-After", String(Math.ceil((current.resetAt - now) / 1000)));
    return res.status(429).json({
      message: "Bạn đã gửi quá nhiều yêu cầu đặt hàng. Vui lòng thử lại sau.",
    });
  }

  current.count += 1;
  next();
};

const resetOrderRateLimitForTests = () => buckets.clear();

module.exports = { orderRateLimit, resetOrderRateLimitForTests };
