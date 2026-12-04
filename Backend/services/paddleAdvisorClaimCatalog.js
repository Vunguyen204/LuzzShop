const crypto = require("node:crypto");

const FIELD_LABELS = Object.freeze({
  average_weight_g: "trọng lượng trung bình", static_weight_min_g: "trọng lượng tối thiểu",
  static_weight_max_g: "trọng lượng tối đa", paddle_width_mm: "chiều rộng mặt vợt",
  paddle_length_mm: "chiều dài tổng thể", handle_length_mm: "chiều dài cán",
  grip_circumference_mm: "chu vi cán", core_thickness_mm: "độ dày lõi",
  balance_point_mm: "điểm cân bằng", swing_weight: "quán tính khi vung vợt (swingweight)",
  twist_weight: "quán tính khi xoắn vợt (twistweight)", face_material: "vật liệu mặt vợt",
  core_material: "vật liệu lõi", construction: "cấu tạo", paddle_shape: "hình dáng vợt",
});

const GLOSSARY = Object.freeze({
  suitability_score: "Điểm phù hợp cho biết cây vợt đáp ứng nhu cầu bạn đã chọn đến mức nào. Đây là chỉ số tham khảo, không phải xác suất, đánh giá chất lượng tuyệt đối hay cam kết hiệu suất.",
  scoring_coverage: "Độ phủ chấm điểm cho biết tỷ lệ tiêu chí có đủ dữ liệu xác minh để đánh giá.",
  static_weight: "Trọng lượng tĩnh không đồng nghĩa với quán tính khi vung vợt.",
});

const shortHash = (value) => crypto.createHash("sha256").update(value).digest("hex").slice(0, 12);
const makeId = (type, key) => `${type.toLowerCase()}:${shortHash(key)}`;
const unique = (values) => [...new Set(values)];

const evidenceForFields = (sources, fields) => (sources || [])
  .filter((source) => source.verification_status === "VERIFIED"
    && fields.every((field) => (source.supported_fields || []).includes(field)))
  .map((source) => Number(source.source_id));

const factText = (productName, fact) => {
  const fields = String(fact.field || "").split("+");
  const label = fields.length === 1 ? FIELD_LABELS[fields[0]] || fields[0] : "giá trị đại diện từ khoảng trọng lượng";
  const unit = fact.unit ? ` ${fact.unit}` : "";
  return `${productName} có ${label} ${fact.value}${unit} theo dữ liệu đã xác minh.`;
};

const buildClaimCatalog = (recommendation, { maxClaims = 80 } = {}) => {
  const claims = [];
  const add = (claim, key) => {
    if (claims.length >= maxClaims) return;
    const id = makeId(claim.type, key);
    if (!claims.some((item) => item.id === id)) claims.push(Object.freeze({ id, ...claim }));
  };

  for (const result of recommendation.results || []) {
    for (const component of result.breakdown || []) {
      if (component.evaluable) {
        for (const fact of component.facts || []) {
          if (fact.value === null || fact.value === undefined) continue;
          const fields = String(fact.field || "").split("+").filter(Boolean);
          const evidenceIds = evidenceForFields(result.sources, fields);
          if (!fields.length || !evidenceIds.length) continue;
          add({
            type: "FACT", product_id: result.product_id, fields, evidence_ids: evidenceIds,
            value: fact.value, unit: fact.unit || null, text: factText(result.product_name, fact),
          }, `${result.product_id}:${fields.join("+")}:${fact.value}:${evidenceIds.join(",")}`);
        }
        add({
          type: "ENGINE_INFERENCE", product_id: result.product_id, criterion: component.criterion,
          rule_ids: component.rule_ids || [], score: component.score,
          text: `${result.product_name} đạt ${component.score}/100 ở tiêu chí ${component.criterion} theo rule của Recommendation Engine.`,
        }, `${result.product_id}:${component.criterion}:${component.score}:${(component.rule_ids || []).join(",")}`);
      }
    }
    (result.reasons || []).forEach((text, index) => add({
      type: "ENGINE_INFERENCE", product_id: result.product_id, criterion: null,
      rule_ids: result.matched_rule_ids || [], text,
    }, `${result.product_id}:reason:${index}:${text}`));
    (result.tradeoffs || []).forEach((text, index) => add({
      type: "LIMITATION", product_id: result.product_id, text,
    }, `${result.product_id}:tradeoff:${index}:${text}`));
    if ((result.missing_specs || []).length) add({
      type: "LIMITATION", product_id: result.product_id, missing_fields: result.missing_specs,
      text: `${result.product_name} còn thiếu dữ liệu xác minh cho: ${result.missing_specs.map((field) => FIELD_LABELS[field] || field).join(", ")}.`,
    }, `${result.product_id}:missing:${result.missing_specs.join(",")}`);
  }
  (recommendation.limitations || []).forEach((text, index) => add({ type: "LIMITATION", product_id: null, text }, `global:${index}:${text}`));
  Object.entries(GLOSSARY).forEach(([key, text]) => add({ type: "GENERAL_EXPLANATION", glossary_key: key, text }, `glossary-v1:${key}`));

  const suggestedQuestions = Object.freeze([
    { id: "compare_top", text: "So sánh các lựa chọn đứng đầu" },
    { id: "explain_score", text: "Điểm phù hợp được hình thành như thế nào?" },
    { id: "show_limitations", text: "Những dữ liệu nào còn thiếu?" },
  ]);
  return Object.freeze({
    version: "advisor-claims-v1", claims: Object.freeze(claims), suggested_questions: suggestedQuestions,
    allowed_product_ids: Object.freeze((recommendation.results || []).map((item) => item.product_id)),
    allowed_evidence_ids: Object.freeze(unique(claims.flatMap((claim) => claim.evidence_ids || []))),
  });
};

module.exports = { FIELD_LABELS, GLOSSARY, buildClaimCatalog };
