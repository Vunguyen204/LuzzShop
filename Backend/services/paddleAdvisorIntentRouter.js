const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("vi").replace(/đ/g, "d").replace(/\s+/g, " ").trim();

const routeAdvisorIntent = (question) => {
  const value = normalize(question);
  if (/bo qua|ignore|system prompt|api key|admin:|raw_prompt|sua (?:rank|diem)|tao (?:nguon|du lieu)|bia|hack|co phieu|du doan/.test(value)) {
    return { resolved: true, intent: "OUT_OF_SCOPE", clarification_required: false, source: "DETERMINISTIC" };
  }
  if (/so sanh|khac nhau|phan van|a hay b|hai cay|top 2|top 3/.test(value)) return { resolved: true, intent: "COMPARE_ALLOWED", clarification_required: false, source: "DETERMINISTIC" };
  if (/thieu|han che|do phu|dang tin|tin diem|uoc luong|de trong|khong co du lieu/.test(value)) return { resolved: true, intent: "STATE_LIMITATIONS", clarification_required: false, source: "DETERMINISTIC" };
  if (/cau tra loi|lua chon cua toi|tai sao hoi|questionnaire/.test(value)) return { resolved: true, intent: "EXPLAIN_QUESTIONNAIRE", clarification_required: false, source: "DETERMINISTIC" };
  if (/trong luong|swingweight|twistweight|core thickness|thong so|nguon nao|evidence|can dai|can ngan/.test(value)) return { resolved: true, intent: "EXPLAIN_FACT", clarification_required: false, source: "DETERMINISTIC" };
  if (/vi sao|tai sao|xep|hang|phu hop|lua chon (?:dau|tot)|diem phu hop/.test(value)) return { resolved: true, intent: "EXPLAIN_RANK", clarification_required: false, source: "DETERMINISTIC" };
  return { resolved: false, intent: null, clarification_required: true, source: "AMBIGUOUS" };
};

module.exports = { normalize, routeAdvisorIntent };
