const repository = require("../repositories/paddleFinderRepository");
const { calculateQuality } = require("./paddleQualityService");
const { scoreCandidate, compareRanked } = require("./paddleScoringService");
const { explainRecommendation } = require("./paddleExplanationService");
const { CONFIG } = require("../config/paddleFinderRules");
const { createContextFingerprint } = require("./paddleContextFingerprintService");

const bump = (object, key) => { object[key] = (object[key] || 0) + 1; };

const recommend = async ({ answers, top_k: topK }) => {
  const snapshot = await repository.findCandidateSnapshot();
  const exclusions = {};
  const scored = [];
  let finderReadyBeforeBudget = 0;

  for (const candidate of snapshot) {
    const { product, spec, sources } = candidate;
    const quality = calculateQuality(product, spec, sources);
    const purchasableVariants = candidate.variants.filter((variant) => Number(variant.status) === 1 && Number(variant.stock) > 0);
    let reason;
    if (Number(product.product_status) !== 1 || !(Number(product.price) > 0)) reason = "NOT_SALEABLE";
    else if (!spec || spec.verification_status !== "VERIFIED") reason = "NOT_VERIFIED";
    else if (!quality.technical_verified || quality.technical_evidence_coverage !== 100) reason = "EVIDENCE_INCOMPLETE";
    else if (!quality.recommendation_eligible) reason = "NOT_FINDER_READY";
    else {
      finderReadyBeforeBudget += 1;
      if (!purchasableVariants.length) reason = "OUT_OF_STOCK";
      else if (Number(product.price) > answers.budget_vnd) reason = "OVER_BUDGET";
    }
    if (reason) { bump(exclusions, reason); continue; }

    const scoringCandidate = { ...candidate, quality };
    const suitability = scoreCandidate(scoringCandidate, answers);
    if (suitability.no_preferences) { bump(exclusions, "INSUFFICIENT_PREFERENCES"); continue; }
    if (!suitability.passes_coverage) { bump(exclusions, "INSUFFICIENT_SCORING_COVERAGE"); continue; }
    const explanation = explainRecommendation(scoringCandidate, suitability);
    scored.push({
      product_id: product.product_id, sku: product.sku, product_name: product.product_name,
      slug: product.slug, brand_name: product.brand_name, image_url: product.image_url,
      price: Number(product.price), total_stock: purchasableVariants.reduce((sum, item) => sum + Number(item.stock), 0),
      purchasable_variants: purchasableVariants.map((item) => ({
        variant_id: item.variant_id, color: item.color, size: item.size, stock: Number(item.stock), image_url: item.image_url,
        price: Number(product.price),
      })),
      suitability: {
        score: suitability.score, score_raw: suitability.score_raw, label: suitability.label,
        scoring_coverage: suitability.scoring_coverage, confidence: suitability.confidence,
        not_a_probability: true, warning: suitability.warning,
      },
      quality: {
        technical_completeness: quality.technical_completeness,
        technical_evidence_coverage: quality.technical_evidence_coverage,
        radar_status: quality.radar_status,
      },
      breakdown: suitability.breakdown,
      matched_rule_ids: [...new Set(suitability.breakdown.flatMap((item) => item.rule_ids))],
      suppressed_rule_ids: suitability.suppressed_rule_ids,
      ...explanation,
    });
  }

  scored.sort(compareRanked);
  const results = scored.slice(0, topK).map((item, index) => ({ ...item, rank: index + 1 }));
  const response = {
    algorithm: { version: CONFIG.algorithmVersion, rule_version: CONFIG.ruleVersion, radar_used: false },
    input: { ...answers, top_k: topK },
    candidate_summary: {
      paddle_products: snapshot.length, finder_ready_before_budget: finderReadyBeforeBudget,
      after_hard_filters: scored.length, ranked: results.length, excluded_by_reason: exclusions,
    },
    results,
    limitations: [
      "Nhóm trọng lượng chỉ là ưu tiên xếp hạng. Finder chưa lọc theo giới hạn gram tuyệt đối.",
      "Các band hình học và trọng lượng là heuristic v1.0, chưa phải kết quả thực nghiệm.",
      "Radar, vật liệu, độ dày lõi và advanced metrics không tham gia xếp hạng.",
      "Điểm phù hợp không phải xác suất hoặc đánh giá chất lượng tuyệt đối của sản phẩm.",
    ],
  };
  if (!results.length) {
    const insufficient = exclusions.INSUFFICIENT_PREFERENCES > 0;
    response.empty_result = insufficient
      ? { code: "INSUFFICIENT_PREFERENCES", message: "Hãy chọn ít nhất một ưu tiên cụ thể, như trọng lượng hoặc tầm với, để hệ thống có căn cứ xếp hạng vợt.", reasons: exclusions }
      : { code: "NO_CANDIDATE", message: "Chưa có vợt đã xác minh, còn hàng và nằm trong điều kiện đã chọn.", reasons: exclusions,
        suggestions: [{ action: "INCREASE_BUDGET", user_must_confirm: true }, { action: "CHANGE_PREFERENCES", user_must_confirm: true }] };
  }
  response.context_fingerprint = createContextFingerprint(response);
  return response;
};

module.exports = { recommend };
