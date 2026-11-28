const { ADVISOR_CONFIG } = require("../config/paddleAdvisorConfig");

const buckets = new Map();
let globalActive = 0;
const clientKey = (req) => req.ip || req.socket?.remoteAddress || "unknown";

const advisorBodyLimit = (req, res, next) => {
  const declared = Number(req.headers["content-length"] || 0);
  const actual = Buffer.byteLength(JSON.stringify(req.body ?? {}), "utf8");
  if (declared > ADVISOR_CONFIG.request.bodyMaxBytes || actual > ADVISOR_CONFIG.request.bodyMaxBytes) {
    return res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Dữ liệu yêu cầu vượt giới hạn 16 KiB" } });
  }
  next();
};

const paddleAdvisorLimits = (req, res, next) => {
  const now = Date.now(); const key = clientKey(req); const current = buckets.get(key) || { minute: [], hour: [], active: 0 };
  current.minute = current.minute.filter((time) => now - time < 60_000);
  current.hour = current.hour.filter((time) => now - time < 3_600_000);
  if (current.minute.length >= ADVISOR_CONFIG.limits.perMinute || current.hour.length >= ADVISOR_CONFIG.limits.perHour) {
    buckets.set(key, current); res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: { code: "ADVISOR_RATE_LIMITED", message: "Bạn đã gửi quá nhiều yêu cầu giải thích. Vui lòng thử lại sau." } });
  }
  if (current.active >= ADVISOR_CONFIG.limits.perIpConcurrency || globalActive >= ADVISOR_CONFIG.limits.globalConcurrency) {
    res.setHeader("Retry-After", "2");
    return res.status(429).json({ error: { code: "ADVISOR_RATE_LIMITED", message: "Dịch vụ đang xử lý quá nhiều yêu cầu. Vui lòng thử lại." } });
  }
  current.minute.push(now); current.hour.push(now); current.active += 1; globalActive += 1; buckets.set(key, current);
  let released = false;
  const release = () => { if (released) return; released = true; current.active = Math.max(0, current.active - 1); globalActive = Math.max(0, globalActive - 1); };
  res.once("finish", release); res.once("close", release); next();
};

const resetPaddleAdvisorLimitsForTests = () => { buckets.clear(); globalActive = 0; };

module.exports = { advisorBodyLimit, paddleAdvisorLimits, resetPaddleAdvisorLimitsForTests };
