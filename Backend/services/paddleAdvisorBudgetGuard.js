class AdvisorBudgetGuard {
  constructor(config = {}, { now = () => new Date() } = {}) {
    this.config = config; this.now = now; this.days = new Map(); this.months = new Map(); this.reservationId = 0;
  }
  keys() { const iso = this.now().toISOString(); return { day: iso.slice(0, 10), month: iso.slice(0, 7) }; }
  record(map, key) { if (!map.has(key)) map.set(key, { requests: 0, tokens: 0, cost: 0, reservations: new Map() }); return map.get(key); }
  estimateCost(inputTokens, outputTokens) {
    const inputPrice = this.config.inputPricePerMillion; const outputPrice = this.config.outputPricePerMillion;
    if (inputPrice == null || outputPrice == null) return null;
    return inputTokens / 1_000_000 * inputPrice + outputTokens / 1_000_000 * outputPrice;
  }
  reserve({ inputTokens, outputTokens }) {
    const { day, month } = this.keys(); const daily = this.record(this.days, day); const monthly = this.record(this.months, month);
    const estimatedTokens = inputTokens + outputTokens; const estimatedCost = this.estimateCost(inputTokens, outputTokens);
    const limits = this.config;
    if (limits.dailyRequests != null && daily.requests + daily.reservations.size + 1 > limits.dailyRequests) return null;
    const reservedTokens = [...daily.reservations.values()].reduce((sum, item) => sum + item.tokens, 0);
    if (limits.dailyTokens != null && daily.tokens + reservedTokens + estimatedTokens > limits.dailyTokens) return null;
    const reservedCost = [...daily.reservations.values()].reduce((sum, item) => sum + (item.cost || 0), 0);
    if (limits.dailyCost != null && (estimatedCost == null || daily.cost + reservedCost + estimatedCost > limits.dailyCost)) return null;
    const monthlyReserved = [...monthly.reservations.values()].reduce((sum, item) => sum + (item.cost || 0), 0);
    if (limits.monthlyCost != null && (estimatedCost == null || monthly.cost + monthlyReserved + estimatedCost > limits.monthlyCost)) return null;
    const id = `r${++this.reservationId}`; const reservation = { id, day, month, tokens: estimatedTokens, cost: estimatedCost };
    daily.reservations.set(id, reservation); monthly.reservations.set(id, reservation); return reservation;
  }
  settle(reservation, usage = {}) {
    if (!reservation) return;
    const daily = this.record(this.days, reservation.day); const monthly = this.record(this.months, reservation.month);
    daily.reservations.delete(reservation.id); monthly.reservations.delete(reservation.id);
    const input = Number(usage.input_tokens) || 0; const output = Number(usage.output_tokens) || 0;
    const tokens = input + output; const cost = this.estimateCost(input, output) || 0;
    for (const record of [daily, monthly]) { record.requests += 1; record.tokens += tokens; record.cost += cost; }
  }
  release(reservation) {
    if (!reservation) return;
    this.record(this.days, reservation.day).reservations.delete(reservation.id);
    this.record(this.months, reservation.month).reservations.delete(reservation.id);
  }
}

module.exports = { AdvisorBudgetGuard };
