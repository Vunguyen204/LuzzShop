class AdvisorCircuitBreaker {
  constructor({ failureThreshold = 5, cooldownMs = 60_000, now = () => Date.now() } = {}) {
    this.failureThreshold = failureThreshold; this.cooldownMs = cooldownMs; this.now = now;
    this.failures = 0; this.openedAt = null; this.probeActive = false;
  }
  acquire() {
    if (this.openedAt === null) return { allowed: true, probe: false };
    if (this.now() - this.openedAt < this.cooldownMs || this.probeActive) return { allowed: false, probe: false };
    this.probeActive = true; return { allowed: true, probe: true };
  }
  success() { this.failures = 0; this.openedAt = null; this.probeActive = false; }
  failure() {
    this.probeActive = false; this.failures += 1;
    if (this.failures >= this.failureThreshold) this.openedAt = this.now();
  }
  releaseProbe() { this.probeActive = false; }
}

module.exports = { AdvisorCircuitBreaker };
