const { CHATBOT_CONFIG } = require("../config/chatbotConfig");
const crypto = require("node:crypto");

const { clientIp, createRateWindow } = require("./rateWindow");
const ownerQuota = createRateWindow({ limit: CHATBOT_CONFIG.limits.perMinute });
const ipQuota = createRateWindow({ limit: CHATBOT_CONFIG.limits.perMinute * 3 });
let globalActive = 0;
const ownerActive = new Map();
const ownerKey = (req) => crypto.createHash("sha256").update(String(req.get("x-chat-session-owner") || req.ip || "anonymous").slice(0, 200)).digest("hex");
const chatbotBodyLimit = (req, res, next) => {
  const length = Number(req.get("content-length") || 0);
  let parsedLength = 0;
  try { parsedLength = Buffer.byteLength(JSON.stringify(req.body || {}), "utf8"); } catch { parsedLength = CHATBOT_CONFIG.limits.bodyBytes + 1; }
  if (length > CHATBOT_CONFIG.limits.bodyBytes || parsedLength > CHATBOT_CONFIG.limits.bodyBytes) return res.status(413).json({ code: "PAYLOAD_TOO_LARGE", message: "Payload chatbot vượt quá 16 KiB" });
  next();
};
const chatbotLimits = (req, res, next) => {
  const key = ownerKey(req);
  if (!ipQuota.take(clientIp(req)) || !ownerQuota.take(key)) return res.status(429).json({ code: "CHAT_RATE_LIMITED", message: "Bạn gửi yêu cầu quá nhanh" });
  const active = ownerActive.get(key) || 0;
  if (globalActive >= CHATBOT_CONFIG.limits.globalConcurrency || active >= CHATBOT_CONFIG.limits.perOwnerConcurrency) return res.status(429).json({ code: "LOCAL_QUEUE_FULL", message: "Chatbot đang bận, vui lòng thử lại" });
  globalActive += 1; ownerActive.set(key, active + 1); let released = false;
  const release = () => { if (released) return; released = true; globalActive = Math.max(0, globalActive - 1); const count = Math.max(0, (ownerActive.get(key) || 1) - 1); if (count) ownerActive.set(key, count); else ownerActive.delete(key); };
  res.once("finish", release); res.once("close", release); next();
};
const resetChatbotLimitsForTests = () => { ipQuota.clear(); ownerQuota.clear(); ownerActive.clear(); globalActive = 0; };

module.exports = { chatbotBodyLimit, chatbotLimits, resetChatbotLimitsForTests };
