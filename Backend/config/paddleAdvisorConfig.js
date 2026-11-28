const numberFromEnv = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const optionalNumberFromEnv = (name) => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
};

const ADVISOR_CONFIG = Object.freeze({
  enabled: process.env.AI_ADVISOR_ENABLED === "true",
  provider: process.env.AI_ADVISOR_PROVIDER || "none",
  allowMock: process.env.AI_ADVISOR_ALLOW_MOCK === "true",
  ollama: Object.freeze({
    enabled: process.env.AI_ADVISOR_OLLAMA_ENABLED === "true",
    endpoint: "http://127.0.0.1:11434",
    model: "qwen3:4b-instruct-2507-q4_K_M",
    contextTokens: 4_096,
    concurrency: 1,
    healthTimeoutMs: numberFromEnv("AI_ADVISOR_OLLAMA_HEALTH_TIMEOUT_MS", 2_000),
  }),
  policyVersion: "advisor-policy-v1.0",
  fingerprintVersion: "advisor-context-v1",
  glossaryVersion: "advisor-glossary-v1",
  request: Object.freeze({ questionMaxChars: 500, bodyMaxBytes: 16 * 1024, topKMin: 1, topKMax: 5 }),
  limits: Object.freeze({
    perMinute: numberFromEnv("AI_ADVISOR_RATE_PER_MINUTE", 5),
    perHour: numberFromEnv("AI_ADVISOR_RATE_PER_HOUR", 30),
    perIpConcurrency: numberFromEnv("AI_ADVISOR_IP_CONCURRENCY", 2),
    globalConcurrency: numberFromEnv("AI_ADVISOR_GLOBAL_CONCURRENCY", 5),
    providerTimeoutMs: numberFromEnv("AI_ADVISOR_PROVIDER_TIMEOUT_MS", 15_000),
    endpointDeadlineMs: numberFromEnv("AI_ADVISOR_ENDPOINT_DEADLINE_MS", 18_000),
    inputTokens: numberFromEnv("AI_ADVISOR_INPUT_TOKEN_CAP", 4_096),
    outputTokens: numberFromEnv("AI_ADVISOR_OUTPUT_TOKEN_CAP", 500),
  }),
  circuit: Object.freeze({ failureThreshold: 5, cooldownMs: 60_000 }),
  budget: Object.freeze({
    dailyRequests: optionalNumberFromEnv("AI_ADVISOR_DAILY_REQUEST_CEILING"),
    dailyTokens: optionalNumberFromEnv("AI_ADVISOR_DAILY_TOKEN_CEILING"),
    dailyCost: optionalNumberFromEnv("AI_ADVISOR_DAILY_COST_CEILING"),
    monthlyCost: optionalNumberFromEnv("AI_ADVISOR_MONTHLY_COST_CEILING"),
    inputPricePerMillion: optionalNumberFromEnv("AI_ADVISOR_INPUT_PRICE_PER_MILLION"),
    outputPricePerMillion: optionalNumberFromEnv("AI_ADVISOR_OUTPUT_PRICE_PER_MILLION"),
  }),
});

module.exports = { ADVISOR_CONFIG, numberFromEnv, optionalNumberFromEnv };
