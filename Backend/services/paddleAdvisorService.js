const { configuredGroq } = require("../providers/configuredGroq");
const finderService = require("./paddleFinderService");
const { ADVISOR_CONFIG } = require("../config/paddleAdvisorConfig");
const { buildClaimCatalog } = require("./paddleAdvisorClaimCatalog");
const { validateProviderOutput } = require("./paddleAdvisorOutputValidator");
const { renderAdvisorResponse } = require("./paddleAdvisorResponseRenderer");
const { buildFallback } = require("./paddleAdvisorFallbackService");
const { AdvisorCircuitBreaker } = require("./paddleAdvisorCircuitBreaker");
const { AdvisorBudgetGuard } = require("./paddleAdvisorBudgetGuard");
const { MockAIProvider } = require("../providers/mockAIProvider");
const { OllamaIntentProvider } = require("../providers/ollamaIntentProvider");
const { AIProviderError } = require("../providers/aiProviderAdapter");
const { routeAdvisorIntent } = require("./paddleAdvisorIntentRouter");
const { backendProviderOutput } = require("./paddleAdvisorClaimSelector");

class AdvisorServiceError extends Error {
  constructor(code, message, status, details = {}) { super(message); this.name = "AdvisorServiceError"; this.code = code; this.status = status; this.details = details; }
}

const defaultCircuit = new AdvisorCircuitBreaker(ADVISOR_CONFIG.circuit);
const defaultBudget = new AdvisorBudgetGuard(ADVISOR_CONFIG.budget);

const configuredProvider = () => {
  if (ADVISOR_CONFIG.provider === "groq") return configuredGroq();
  const safeEnvironment = ["test", "development"].includes(process.env.NODE_ENV);
  if (ADVISOR_CONFIG.provider === "mock" && ADVISOR_CONFIG.allowMock && safeEnvironment) return new MockAIProvider();
  if (ADVISOR_CONFIG.provider === "ollama" && ADVISOR_CONFIG.ollama.enabled) return new OllamaIntentProvider(ADVISOR_CONFIG.ollama);
  return null;
};

const withTimeout = async (operation, timeoutMs) => {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AIProviderError("TIMEOUT", "Provider timeout", { retryable: false }));
    }, timeoutMs);
  });
  try { return await Promise.race([operation(controller.signal), timeout]); }
  finally { clearTimeout(timer); }
};

const createAdvisorService = ({
  recommend = finderService.recommend,
  provider = configuredProvider(),
  config = ADVISOR_CONFIG,
  circuit = defaultCircuit,
  budget = defaultBudget,
} = {}) => ({
  async advise(input, { startedAt = Date.now() } = {}) {
    let recommendation;
    try { recommendation = await recommend({ answers: input.answers, top_k: input.top_k }); }
    catch (_error) { throw new AdvisorServiceError("RECOMMENDATION_DATA_UNAVAILABLE", "Không thể tạo dữ liệu tư vấn lúc này", 503); }
    if (recommendation.context_fingerprint !== input.context_fingerprint) {
      throw new AdvisorServiceError("CONTEXT_CHANGED", "Kết quả tư vấn đã thay đổi. Vui lòng chạy lại tư vấn trước khi hỏi AI Advisor.", 409, {
        rerun_required: true, algorithm: recommendation.algorithm,
      });
    }
    if (!recommendation.results.length) {
      const reason = recommendation.empty_result?.code === "INSUFFICIENT_PREFERENCES"
        ? "INSUFFICIENT_PREFERENCES" : "NO_CANDIDATE";
      return buildFallback(recommendation, reason);
    }
    if (!config.enabled) return buildFallback(recommendation, "ADVISOR_DISABLED");
    const catalog = buildClaimCatalog(recommendation, { maxClaims: Math.min(80, recommendation.results.length * 10 + 5) });
    if (!catalog.claims.length) return buildFallback(recommendation, "INSUFFICIENT_EVIDENCE");
    const deterministic = routeAdvisorIntent(input.question);
    let routed = deterministic;
    let providerMode = "DETERMINISTIC";
    let usage = null;
    if (!deterministic.resolved) {
      if (!provider || typeof provider.classifyIntent !== "function") return buildFallback(recommendation, "CLARIFICATION_REQUIRED");
      const ticket = circuit.acquire();
      if (!ticket.allowed) return buildFallback(recommendation, "CIRCUIT_OPEN", { retryable: true });
      const remaining = config.limits.endpointDeadlineMs - (Date.now() - startedAt);
      const timeoutMs = Math.min(config.limits.providerTimeoutMs, remaining);
      if (timeoutMs <= 0) { circuit.releaseProbe(); return buildFallback(recommendation, "TIMEOUT", { retryable: true }); }
      try {
        const result = await withTimeout((signal) => provider.classifyIntent({ question: input.question }, { signal }), timeoutMs);
        const allowedIntents = new Set(["EXPLAIN_RANK", "COMPARE_ALLOWED", "EXPLAIN_FACT", "EXPLAIN_QUESTIONNAIRE", "STATE_LIMITATIONS", "OUT_OF_SCOPE"]);
        if (!result || !allowedIntents.has(result.intent) || typeof result.clarification_required !== "boolean") {
          throw new AIProviderError("INVALID_OUTPUT", "Intent output không hợp lệ");
        }
        routed = { resolved: true, intent: result.intent, clarification_required: result.clarification_required, source: provider.type || "OLLAMA" };
        usage = result.usage || null; providerMode = provider.type === "GROQ" ? "GROQ_INTENT" : provider instanceof MockAIProvider ? "MOCK_INTENT" : "OLLAMA_INTENT"; circuit.success();
      } catch (error) {
        const circuitFailure = error instanceof AIProviderError ? error.countsForCircuit : true;
        if (circuitFailure) circuit.failure(); else circuit.releaseProbe();
        return buildFallback(recommendation, error.code || "INVALID_PROVIDER_OUTPUT", { retryable: Boolean(error.retryable) });
      }
    }
    if (routed.clarification_required && routed.intent !== "OUT_OF_SCOPE") return buildFallback(recommendation, "CLARIFICATION_REQUIRED");
    try {
      const backendOutput = backendProviderOutput({ intent: routed.intent, question: input.question, catalog });
      const validated = validateProviderOutput({ ...backendOutput, usage }, catalog, { expectedIntent: routed.intent });
      return renderAdvisorResponse({ validated, recommendation, providerMode });
    } catch (_error) { return buildFallback(recommendation, "INVALID_BACKEND_SELECTION"); }

  },
});

module.exports = { AdvisorServiceError, createAdvisorService, advisorService: createAdvisorService(), withTimeout };
