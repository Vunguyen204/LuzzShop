const crypto = require("node:crypto");

const FINGERPRINT_VERSION = "advisor-context-v1";

const canonicalize = (value) => {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  return Object.keys(value).sort().reduce((result, key) => {
    if (value[key] !== undefined) result[key] = canonicalize(value[key]);
    return result;
  }, {});
};

const fingerprintContext = (response) => ({
  version: FINGERPRINT_VERSION,
  algorithm: response.algorithm,
  input: response.input,
  candidate_summary: response.candidate_summary,
  results: (response.results || []).map((item) => ({
    rank: item.rank,
    product_id: item.product_id,
    price: item.price,
    total_stock: item.total_stock,
    purchasable_variants: item.purchasable_variants,
    suitability: item.suitability,
    quality: item.quality,
    breakdown: item.breakdown,
    matched_rule_ids: item.matched_rule_ids,
    suppressed_rule_ids: item.suppressed_rule_ids,
    reasons: item.reasons,
    tradeoffs: item.tradeoffs,
    missing_specs: item.missing_specs,
    sources: item.sources,
  })),
  empty_result: response.empty_result || null,
  limitations: response.limitations || [],
});

const createContextFingerprint = (response) => {
  const serialized = JSON.stringify(canonicalize(fingerprintContext(response)));
  const digest = crypto.createHash("sha256").update(serialized, "utf8").digest("hex");
  return `${FINGERPRINT_VERSION}:${digest}`;
};

const isContextFingerprint = (value) => typeof value === "string"
  && new RegExp(`^${FINGERPRINT_VERSION}:[a-f0-9]{64}$`).test(value);

module.exports = { FINGERPRINT_VERSION, canonicalize, fingerprintContext, createContextFingerprint, isContextFingerprint };
