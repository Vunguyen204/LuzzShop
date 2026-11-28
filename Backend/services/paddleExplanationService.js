const { TECHNICAL_FIELDS } = require("../config/paddleRubric");

const criterionLabels = {
  weight_fit: "trọng lượng", face_fit: "chiều rộng mặt vợt", length_fit: "chiều dài tổng thể", handle_fit: "chiều dài cán",
};

const explainRecommendation = (candidate, suitability) => {
  const reasons = []; const tradeoffs = [];
  for (const component of suitability.breakdown) {
    if (!component.evaluable) {
      tradeoffs.push(`Chưa đủ dữ liệu có nguồn VERIFIED để đánh giá ${criterionLabels[component.criterion]}.`);
      continue;
    }
    const fact = component.facts[0];
    const value = `${String(fact.value).replace(".", ",")} ${fact.unit}`;
    if (component.criterion === "weight_fit") {
      const semantics = fact.semantics === "AVERAGE" ? "trọng lượng trung bình công bố" : "trung điểm khoảng trọng lượng công bố";
      (component.score >= 70 ? reasons : tradeoffs).push(`${value} (${semantics}) thuộc band ${component.actual_band}; đây không phải swingweight.`);
    } else if (component.criterion === "face_fit") {
      (component.score >= 70 ? reasons : tradeoffs).push(`Mặt vợt rộng ${value} khớp ở mức ${component.actual_band}; chiều rộng chỉ là proxy hình học, không phải phép đo sweet spot.`);
    } else if (component.criterion === "length_fit") {
      (component.score >= 70 ? reasons : tradeoffs).push(`Chiều dài ${value} khớp band ${component.actual_band}; không được diễn giải là power thực đo.`);
    } else if (component.criterion === "handle_fit") {
      (component.score >= 70 ? reasons : tradeoffs).push(`Cán dài ${value} khớp band ${component.actual_band}; người dùng vẫn nên thử cầm thực tế.`);
    }
  }
  if (suitability.warning) tradeoffs.push(suitability.warning);
  if (candidate.spec.swing_weight == null) tradeoffs.push("Chưa có swingweight nên chưa đánh giá được tốc độ vung thực tế.");
  const usedFields = new Set(suitability.breakdown.flatMap((item) => item.facts.map((fact) => fact.field).flatMap((field) => field.split("+"))));
  const sources = candidate.sources.filter((source) => source.verification_status === "VERIFIED" && source.supported_fields.some((field) => usedFields.has(field)))
    .map((source) => ({
      source_id: source.paddle_spec_source_id, title: source.source_title, url: source.source_locator,
      verification_status: source.verification_status,
      supported_fields: source.supported_fields.filter((field) => usedFields.has(field)),
    }));
  const missingSpecs = TECHNICAL_FIELDS.filter((field) => candidate.spec[field] == null);
  return { reasons: [...new Set(reasons)], tradeoffs: [...new Set(tradeoffs)], missing_specs: missingSpecs, sources };
};

module.exports = { explainRecommendation };
