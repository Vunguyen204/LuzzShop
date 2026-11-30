const buildFallback = (recommendation, reason, { retryable = false } = {}) => {
  const empty = ["NO_CANDIDATE", "INSUFFICIENT_PREFERENCES"].includes(reason);
  return {
    status: empty ? "NO_CANDIDATE" : reason === "ADVISOR_DISABLED" ? "ADVISOR_DISABLED" : "DEGRADED",
    mode: "TEMPLATE_FALLBACK",
    answer: empty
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
    references: { product_ids: [], evidence_ids: [], claims: [] },
    recommendations: recommendation.results.map((item) => ({
      rank: item.rank, product_id: item.product_id, reasons: item.reasons || [], tradeoffs: item.tradeoffs || [],
    })),
    limitations: recommendation.limitations || [],
  };
};

module.exports = { buildFallback };
