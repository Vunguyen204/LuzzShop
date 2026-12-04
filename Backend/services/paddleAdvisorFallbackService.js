const { customerExplanation } = require("./paddleAdvisorResponseRenderer");

const fallbackCopy = {
  CLARIFICATION_REQUIRED: "Bạn muốn hiểu lý do đề xuất, so sánh các gợi ý hay xem dữ liệu còn thiếu? Hãy nêu rõ điều bạn muốn biết để mình có thể giải thích.",
  INSUFFICIENT_EVIDENCE: "Chưa có đủ dữ liệu đã xác minh để giải thích thêm về kết quả này. Bạn vẫn có thể xem các lý do và điểm cần cân nhắc đang hiển thị.",
};

const buildFallback = (recommendation, reason, { retryable = false } = {}) => {
  const empty = ["NO_CANDIDATE", "INSUFFICIENT_PREFERENCES"].includes(reason);
  return {
    status: empty ? "NO_CANDIDATE" : reason === "ADVISOR_DISABLED" ? "ADVISOR_DISABLED" : "DEGRADED",
    mode: "TEMPLATE_FALLBACK",
    answer: empty
      ? recommendation.empty_result?.message || "Chưa có sản phẩm phù hợp để giải thích."
      : fallbackCopy[reason] || "Mình chưa thể giải thích thêm lúc này. Bạn vẫn có thể xem các lý do đề xuất và điểm cần cân nhắc trong kết quả tư vấn.",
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
      rank: item.rank, product_id: item.product_id,
      reasons: (item.reasons || []).map(customerExplanation),
      tradeoffs: (item.tradeoffs || []).map(customerExplanation),
    })),
    limitations: recommendation.limitations || [],
  };
};

module.exports = { buildFallback };
