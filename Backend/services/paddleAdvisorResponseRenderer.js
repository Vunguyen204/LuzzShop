const { FIELD_LABELS, GLOSSARY } = require("./paddleAdvisorClaimCatalog");

// Presentation labels match the Finder score breakdown.
const CRITERION_LABELS = Object.freeze({
  weight_fit: "Trọng lượng tĩnh",
  face_fit: "Chiều rộng mặt vợt",
  length_fit: "Chiều dài tổng thể",
  handle_fit: "Chiều dài cán",
});

const SIZE_GROUPS = { COMPACT: "gọn", SHORT: "ngắn", STANDARD: "tiêu chuẩn", LONG: "dài" };
const WEIGHT_GROUPS = { LIGHT: "nhẹ", MEDIUM: "trung bình", HEAVY: "đầm" };
const FACE_GROUPS = { WIDE: "rộng", STANDARD: "tiêu chuẩn", NARROW: "hẹp" };

const customerExplanation = (text) => text
  .replace(/thuộc band (LIGHT|MEDIUM|HEAVY)\b/g, (_, band) => `thuộc nhóm trọng lượng ${WEIGHT_GROUPS[band]}`)
  .replace(/khớp band (COMPACT|SHORT|STANDARD|LONG)\b/g, (_, band) => `thuộc nhóm kích thước ${SIZE_GROUPS[band]}`)
  .replace(/khớp ở mức (WIDE|STANDARD|NARROW)\b/g, (_, band) => `thuộc nhóm mặt vợt ${FACE_GROUPS[band]}`)
  .replace(/có nguồn VERIFIED/g, "có nguồn đã xác minh")
  .replace(/proxy hình học/g, "chỉ số tham khảo từ hình học")
  .replace(/power thực đo/g, "sức mạnh được đo trực tiếp");

const fieldLabel = (field) => FIELD_LABELS[field] || "thông số chưa có nhãn hiển thị";

function claimLine(claim) {
  if (claim.type === "FACT") {
    const label = claim.fields.length > 1 ? "Giá trị đại diện từ khoảng trọng lượng" : fieldLabel(claim.fields[0]);
    return `${label[0].toUpperCase()}${label.slice(1)} — ${claim.value}${claim.unit ? ` ${claim.unit}` : ""} theo dữ liệu đã xác minh.`;
  }
  if (claim.criterion) {
    const label = CRITERION_LABELS[claim.criterion] || "Tiêu chí phù hợp";
    return `${label} — ${Number.isFinite(claim.score) ? `${claim.score}/100` : "chưa có điểm thành phần"}.`;
  }
  if (claim.missing_fields?.length) {
    return `Chưa có dữ liệu xác minh về ${claim.missing_fields.map(fieldLabel).join(", ")}.`;
  }
  return customerExplanation(claim.text);
}

function renderAnswer(validated, results) {
  if (validated.status === "REFUSED") {
    return "Mình chỉ có thể giải thích các gợi ý dựa trên dữ liệu đã xác minh. Mình không thể thay đổi điểm, thứ hạng hoặc tạo dữ liệu mới.";
  }
  if (validated.status === "INSUFFICIENT_DATA") {
    return "Chưa có đủ dữ liệu đã xác minh để trả lời câu hỏi này. Bạn có thể hỏi về lý do đề xuất hoặc thông số đang hiển thị.";
  }

  const groups = new Map();
  for (const claim of validated.claims) {
    const id = claim.product_id ?? null;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(claimLine(claim));
  }
  const sections = [];
  if (validated.intent === "COMPARE_ALLOWED") {
    sections.push(results.length === 1
      ? "Hiện chỉ có một gợi ý nên chưa có sản phẩm thứ hai để đối chiếu."
      : "Dưới đây là các tiêu chí có dữ liệu để bạn đối chiếu theo nhu cầu của mình.");
  }
  for (const [id, lines] of groups) {
    const product = results.find((item) => item.product_id === id);
    sections.push([product?.product_name, ...lines.map((line) => `• ${line}`)].filter(Boolean).join("\n"));
  }
  if (validated.claims.some((claim) => claim.criterion && Number.isFinite(claim.score)) &&
      !validated.claims.some((claim) => claim.glossary_key === "suitability_score")) {
    sections.push(GLOSSARY.suitability_score);
  }
  return sections.join("\n\n");
}

const renderAdvisorResponse = ({ validated, recommendation, providerMode = "MOCK" }) => ({
  status: validated.status,
  mode: providerMode,
  answer: renderAnswer(validated, recommendation.results),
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
  limitations: [
    ...validated.claims.filter((claim) => claim.type === "LIMITATION").map((claim) =>
      claim.missing_fields?.length ? customerExplanation(claim.text) : claimLine(claim)),
    "Ưu tiên trọng lượng chỉ ảnh hưởng xếp hạng. Kết quả không xác nhận vợt nằm dưới một mức gram tuyệt đối.",
  ],
  suggested_questions: validated.suggestedQuestions,
});

module.exports = { customerExplanation, renderAdvisorResponse };
