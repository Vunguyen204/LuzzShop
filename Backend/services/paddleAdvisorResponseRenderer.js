const renderAdvisorResponse = ({ validated, recommendation, providerMode = "MOCK" }) => ({
  status: validated.status,
  mode: providerMode,
  answer: validated.claims.map((claim) => claim.text).join(" "),
  context: {
    algorithm_version: recommendation.algorithm.version,
    rule_version: recommendation.algorithm.rule_version,
    context_fingerprint: recommendation.context_fingerprint,
    status: "CURRENT",
    result_product_ids: recommendation.results.map((item) => item.product_id),
  },
  references: {
    product_ids: validated.productIds,
    evidence_ids: validated.evidenceIds,
    claims: validated.claims.map((claim) => ({
      claim_id: claim.id, type: claim.type, product_id: claim.product_id ?? null,
      fields: claim.fields || [], evidence_ids: claim.evidence_ids || [],
    })),
  },
  limitations: validated.claims.filter((claim) => claim.type === "LIMITATION").map((claim) => claim.text),
  suggested_questions: validated.suggestedQuestions,
});

module.exports = { renderAdvisorResponse };
