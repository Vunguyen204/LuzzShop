const { ADVISOR_CONFIG } = require("../config/paddleAdvisorConfig");

const { clientIp, createRateWindow } = require("./rateWindow");
const hour = createRateWindow({ limit: ADVISOR_CONFIG.limits.perHour, windowMs: 3_600_000 });
const minute = { limit: ADVISOR_CONFIG.limits.perMinute, windowMs: 60_000 };
const activeByIp = new Map();
let globalActive = 0;

const advisorBodyLimit = (req, res, next) => {
  const declared = Number(req.headers["content-length"] || 0);
  const actual = Buffer.byteLength(JSON.stringify(req.body ?? {}), "utf8");
  if (declared > ADVISOR_CONFIG.request.bodyMaxBytes || actual > ADVISOR_CONFIG.request.bodyMaxBytes) {
    return res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Dữ liệu yêu cầu vượt giới hạn 16 KiB" } });
  }
  next();
};

const paddleAdvisorLimits = (req, res, next) => {
  const key = clientIp(req);
  const active = activeByIp.get(key) || 0;
  if (active >= ADVISOR_CONFIG.limits.perIpConcurrency || globalActive >= ADVISOR_CONFIG.limits.globalConcurrency) {
    res.setHeader("Retry-After", "2");
    return res.status(429).json({ error: { code: "ADVISOR_RATE_LIMITED", message: "Dịch vụ đang xử lý quá nhiều yêu cầu. Vui lòng thử lại." } });
  }
  if (!hour.take(key, minute)) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: { code: "ADVISOR_RATE_LIMITED", message: "Bạn đã gửi quá nhiều yêu cầu giải thích. Vui lòng thử lại sau." } });
  }
  activeByIp.set(key, active + 1); globalActive += 1;
  let released = false;
  const release = () => { if (released) return; released = true; const count = activeByIp.get(key) - 1; if (count > 0) activeByIp.set(key, count); else activeByIp.delete(key); globalActive = Math.max(0, globalActive - 1); };
  res.once("finish", release); res.once("close", release); next();
};

const resetPaddleAdvisorLimitsForTests = () => { hour.clear(); activeByIp.clear(); globalActive = 0; };

module.exports = { advisorBodyLimit, paddleAdvisorLimits, resetPaddleAdvisorLimitsForTests };
