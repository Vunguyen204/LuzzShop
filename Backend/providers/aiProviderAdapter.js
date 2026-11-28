class AIProviderError extends Error {
  constructor(code, message, { retryable = false, countsForCircuit = true, usage = null } = {}) {
    super(message); this.name = "AIProviderError"; this.code = code;
    this.retryable = retryable; this.countsForCircuit = countsForCircuit; this.usage = usage;
  }
}

class AIProviderAdapter {
  get capabilities() { return { structuredOutput: true, abortSignal: true, usageMetadata: true }; }
  async generateStructured() { throw new Error("generateStructured must be implemented"); }
}

module.exports = { AIProviderAdapter, AIProviderError };
