const { AIProviderAdapter, AIProviderError } = require("./aiProviderAdapter");

class MockAIProvider extends AIProviderAdapter {
  constructor({ scenario = "valid", delayMs = 0 } = {}) { super(); this.scenario = scenario; this.delayMs = delayMs; }

  async generateStructured(input, { signal } = {}) {
    if (this.delayMs) await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, this.delayMs);
      signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new AIProviderError("TIMEOUT", "Mock timeout", { retryable: false })); }, { once: true });
    });
    if (signal?.aborted || this.scenario === "timeout") throw new AIProviderError("TIMEOUT", "Mock timeout");
    if (this.scenario === "unavailable") throw new AIProviderError("UNAVAILABLE", "Mock unavailable", { retryable: true });
    if (this.scenario === "rate_limit") throw new AIProviderError("RATE_LIMITED", "Mock provider rate limit", { retryable: true });
    if (this.scenario === "invalid_json") return "{";
    if (this.scenario === "empty") return null;
    const available = input.authoritative_context.claims;
    const preferredType = input.expected_intent === "EXPLAIN_FACT" ? "FACT"
      : input.expected_intent === "STATE_LIMITATIONS" ? "LIMITATION" : "ENGINE_INFERENCE";
    const preferred = available.filter((item) => item.type === preferredType);
    let selection = (preferred.length ? preferred : available).slice(0, 4);
    if (input.expected_intent === "COMPARE_ALLOWED") {
      const seen = new Set();
      selection = available.filter((item) => item.type === "ENGINE_INFERENCE" && item.product_id != null)
        .filter((item) => { if (seen.has(item.product_id)) return false; seen.add(item.product_id); return true; })
        .slice(0, 4);
    }
    const base = {
      status: "OK", intent: input.expected_intent,
      claim_ids: selection.map((item) => item.id),
      suggested_question_ids: input.authoritative_context.suggested_question_ids.slice(0, 2),
      usage: { input_tokens: 128, output_tokens: 64 },
    };
    if (this.scenario === "invalid_schema") return { answer: "free text is not allowed" };
    if (this.scenario === "unknown_claim") return { ...base, claim_ids: ["fact:not-in-context"] };
    if (this.scenario === "outside_context") return { ...base, product_ids: [999999] };
    if (this.scenario === "truncated") return { status: "OK", intent: "EXPLAIN_RANK" };
    if (this.scenario === "oversized") return { ...base, claim_ids: Array(100).fill(base.claim_ids[0]) };
    return base;
  }

  async classifyIntent(input, { signal } = {}) {
    if (this.delayMs) await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, this.delayMs);
      signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new AIProviderError("TIMEOUT", "Mock timeout")); }, { once: true });
    });
    if (signal?.aborted || this.scenario === "timeout") throw new AIProviderError("TIMEOUT", "Mock timeout");
    if (this.scenario === "unavailable") throw new AIProviderError("UNAVAILABLE", "Mock unavailable");
    if (this.scenario === "invalid_json") return "{";
    if (this.scenario === "unknown_intent") return { intent: "DELETE_RANK", clarification_required: false };
    if (this.scenario === "invalid_intent_schema") return { intent: "EXPLAIN_RANK", claims: ["fake"] };
    return { intent: input.mockIntent || "EXPLAIN_RANK", clarification_required: false, usage: { input_tokens: 32, output_tokens: 8 } };
  }
}

module.exports = { MockAIProvider };
