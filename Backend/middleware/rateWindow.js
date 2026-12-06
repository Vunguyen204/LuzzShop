const clientIp = (req) => req.ip || req.socket?.remoteAddress || "unknown";

function createRateWindow({ limit, windowMs = 60_000, maxKeys = 4096, clock = Date.now }) {
  const buckets = new Map();
  let cleanupAt = 0;

  function take(key, shorterWindow) {
    const now = clock();
    const cutoff = now - windowMs;
    if (now >= cleanupAt) {
      for (const [bucketKey, times] of buckets) {
        if (times.at(-1) <= cutoff) buckets.delete(bucketKey);
      }
      cleanupAt = now + Math.min(windowMs, 60_000);
    }
    const times = (buckets.get(key) || []).filter((time) => time > cutoff);
    if (times.length >= limit || (!buckets.has(key) && buckets.size >= maxKeys)) return false;
    if (shorterWindow && times.filter((time) => time > now - shorterWindow.windowMs).length >= shorterWindow.limit) return false;
    times.push(now);
    buckets.set(key, times);
    return true;
  }

  return { take, clear() { buckets.clear(); cleanupAt = 0; } };
}

module.exports = { clientIp, createRateWindow };
