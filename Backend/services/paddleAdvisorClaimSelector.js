const { normalize } = require("./paddleAdvisorIntentRouter");

const selectBackendClaims = ({ intent, question, catalog }) => {
  const value = normalize(question); const claims = catalog.claims;
  if (intent === "OUT_OF_SCOPE") return { status: "REFUSED", claimIds: [] };
  let candidates = [];
  if (intent === "EXPLAIN_FACT") {
    candidates = claims.filter((claim) => claim.type === "FACT");
    if (/do phu|diem phu hop|xac suat/.test(value)) candidates = claims.filter((claim) => claim.type === "GENERAL_EXPLANATION");
  } else if (intent === "STATE_LIMITATIONS") {
    candidates = claims.filter((claim) => claim.type === "LIMITATION" || (claim.type === "GENERAL_EXPLANATION" && /do phu/.test(value)));
  } else if (intent === "COMPARE_ALLOWED") {
    const seen = new Set();
    candidates = claims.filter((claim) => claim.type === "ENGINE_INFERENCE" && claim.product_id != null)
      .filter((claim) => { if (seen.has(claim.product_id)) return false; seen.add(claim.product_id); return true; });
  } else {
    candidates = claims.filter((claim) => claim.type === "ENGINE_INFERENCE");
    const firstProduct = catalog.allowed_product_ids[0];
    const scoped = candidates.filter((claim) => claim.product_id === firstProduct);
    if (scoped.length) candidates = scoped;
  }
  const claimIds = candidates.slice(0, 4).map((claim) => claim.id);
  return { status: claimIds.length ? "OK" : "INSUFFICIENT_DATA", claimIds };
};

const backendProviderOutput = ({ intent, question, catalog }) => {
  const selection = selectBackendClaims({ intent, question, catalog });
  return { status: selection.status, intent, claim_ids: selection.claimIds,
    suggested_question_ids: catalog.suggested_questions.slice(0, 2).map((item) => item.id) };
};

module.exports = { selectBackendClaims, backendProviderOutput };
