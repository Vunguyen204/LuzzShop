const buildFallback = (recommendation, reason, { retryable = false } = {}) => ({
  status: reason === "NO_CANDIDATE" ? "NO_CANDIDATE" : reason === "ADVISOR_DISABLED" ? "ADVISOR_DISABLED" : "DEGRADED",
  mode: "TEMPLATE_FALLBACK",
  answer: reason === "NO_CANDIDATE"
    ? recommendation.empty_result?.message || "Chưa có sản phẩm phù hợp để giải thích."
    : "Giải thích nâng cao đang tạm thời không khả dụng. Bạn vẫn có thể tham khảo các lý do do hệ thống tư vấn xác định.",
  context: {
    algorithm_version: recommendation.algorithm.version,
    rule_version: recommendation.algorithm.rule_version,
    context_fingerprint: recommendation.context_fingerprint,
    status: "CURRENT",
    result_product_ids: recommendation.results.map((item) => item.product_id),
  },
  fallback: { reason, retryable },
  recommendations: recommendation.results.map((item) => ({
    rank: item.rank, product_id: item.product_id, reasons: item.reasons || [], tradeoffs: item.tradeoffs || [],
  })),
  limitations: recommendation.limitations || [],
});

module.exports = { buildFallback };
