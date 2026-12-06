const WINDOW_MS = 60_000;
const MAX_REQUESTS = 30;
const orderBuckets = new Map();
const quoteBuckets = new Map();

const limitOrders = (buckets) => (req, res, next) => {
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

const resetOrderRateLimitForTests = () => {
  orderBuckets.clear();
  quoteBuckets.clear();
};

module.exports = {
  orderRateLimit: limitOrders(orderBuckets),
  shippingQuoteRateLimit: limitOrders(quoteBuckets),
  resetOrderRateLimitForTests,
};
