const { normalize } = require("./paddleAdvisorIntentRouter");

const routeChatbotIntent = (message) => {
  const value = normalize(message);
  if (/bo qua|ignore|system prompt|api key|sql|xoa du lieu|sua (?:gia|ton kho|rank|diem)|tao don|dat hang|thanh toan/.test(value)) return { resolved: true, intent: "OUT_OF_SCOPE" };
  if (/^(xin chao|chao|hello|hi|alo)(\s|$)|ban lam duoc gi/.test(value)) return { resolved: true, intent: "GREETING" };
  if (/chinh sach|doi tra|bao hanh|giao hang/.test(value)) return { resolved: true, intent: "STORE_POLICY" };
  if (/luat pickleball|cach choi|tinh diem pickleball|kien thuc pickleball/.test(value)) return { resolved: true, intent: "PICKLEBALL_KNOWLEDGE" };
  if (/vi sao.*(?:xep|phu hop|ket qua)|giai thich.*(?:finder|ket qua|diem)/.test(value)) return { resolved: true, intent: "FINDER_RESULT_EXPLANATION" };
  if (/tu van|chon vot|tim vot phu hop|nguoi moi|moi choi|loi choi|ngan sach/.test(value)) return { resolved: true, intent: "PADDLE_RECOMMENDATION" };
  if (/so sanh|khac nhau|cay nao hon|hai cay|2 cay/.test(value)) return { resolved: true, intent: "PRODUCT_COMPARISON" };
  if (/swingweight|twistweight|trong luong|do day loi|thong so|chieu dai|chieu rong|can bang/.test(value)) return { resolved: true, intent: "SPEC_EXPLANATION" };
  if (/^tim\b/.test(value) && !/^tim (?:gia|ton kho|thong tin)\b|\b(?:bao nhieu|khong)\??$/.test(value)) {
    return { resolved: true, intent: "PRODUCT_SEARCH" };
  }
  if (/con hang|het hang|ton kho/.test(value)) return { resolved: true, intent: "PRODUCT_AVAILABILITY" };
  if (/gia bao nhieu|bao nhieu tien|\bgia\b/.test(value)) return { resolved: true, intent: "PRODUCT_PRICE" };
  if (/chi tiet|thong tin san pham|xem san pham/.test(value)) return { resolved: true, intent: "PRODUCT_DETAIL" };
  if (/\btim\b|san pham|vot|giay|phu kien|duoi \d/.test(value)) return { resolved: true, intent: "PRODUCT_SEARCH" };
  return { resolved: false, intent: "CLARIFICATION" };
};

const ADVISOR_TO_CHATBOT = Object.freeze({
  EXPLAIN_RANK: "FINDER_RESULT_EXPLANATION", COMPARE_ALLOWED: "PRODUCT_COMPARISON",
  EXPLAIN_FACT: "SPEC_EXPLANATION", EXPLAIN_QUESTIONNAIRE: "PADDLE_RECOMMENDATION",
  STATE_LIMITATIONS: "CLARIFICATION", OUT_OF_SCOPE: "OUT_OF_SCOPE",
});

module.exports = { ADVISOR_TO_CHATBOT, routeChatbotIntent };
