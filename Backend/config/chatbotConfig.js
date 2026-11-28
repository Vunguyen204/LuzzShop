const positiveInt = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

const CHATBOT_CONFIG = Object.freeze({
  enabled: process.env.CHATBOT_ENABLED === "true",
  ollamaEnabled: process.env.CHATBOT_OLLAMA_ENABLED === "true",
  session: Object.freeze({
    idleTtlMs: 20 * 60_000,
    absoluteTtlMs: 60 * 60_000,
    maxTurns: 12,
    maxSessions: positiveInt("CHATBOT_MAX_SESSIONS", 500),
    duplicateTtlMs: 5 * 60_000,
  }),
  limits: Object.freeze({
    bodyBytes: 16 * 1024,
    messageChars: 500,
    perMinute: positiveInt("CHATBOT_RATE_PER_MINUTE", 20),
    perOwnerConcurrency: positiveInt("CHATBOT_OWNER_CONCURRENCY", 2),
    globalConcurrency: positiveInt("CHATBOT_GLOBAL_CONCURRENCY", 10),
  }),
});

module.exports = { CHATBOT_CONFIG };
