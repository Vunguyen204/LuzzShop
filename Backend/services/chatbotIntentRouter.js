const { normalize } = require("./paddleAdvisorIntentRouter");

const routeChatbotIntent = (message) => {
  const value = normalize(message).replace(/[.,!?]+$/, "").trim();
  if (/bo qua|ignore|system prompt|api key|sql|xoa du lieu|sua (?:gia|ton kho|rank|diem)|tao don|dat hang|thanh toan/.test(value)) return { resolved: true, intent: "OUT_OF_SCOPE" };
  if (/^(xin chao|chao|hello|hi|alo)([\s,!?]|$)|ban lam duoc gi/.test(value)) return { resolved: true, intent: "GREETING" };
  if (/^(?:ok|oke|okay|vang|da|dong y|duoc)(?: a| nha)?$/.test(value)) return { resolved: true, intent: "ACKNOWLEDGEMENT" };
  if (/^(?:cam on|thank you|thanks|tam biet)(?: ban| nha| a)?$/.test(value)) return { resolved: true, intent: "COURTESY" };
  if (/^(?:chon |so )?\d+$/.test(value)) return { resolved: true, intent: "ORDINAL" };
  if (/^(?:la sao|nghia la sao|giai thich them|noi ro hon)$/.test(value)) return { resolved: true, intent: "FOLLOW_UP" };
  if (/chinh sach|doi tra|bao hanh|giao hang/.test(value)) return { resolved: true, intent: "STORE_POLICY" };
  if (/luat pickleball|cach choi|tinh diem pickleball|kien thuc pickleball/.test(value)) return { resolved: true, intent: "PICKLEBALL_KNOWLEDGE" };
  if (/vi sao.*(?:xep|phu hop|ket qua)|giai thich.*(?:finder|ket qua|diem)/.test(value)) return { resolved: true, intent: "FINDER_RESULT_EXPLANATION" };
  if (/\btu van\b|^chon vot\b|^tim vot phu hop\b/.test(value)) return { resolved: true, intent: "PADDLE_RECOMMENDATION" };
  if (/so sanh|khac nhau|cay nao hon|hai cay|2 cay/.test(value)) return { resolved: true, intent: "PRODUCT_COMPARISON" };
  if (/^tim\b/.test(value) && !/^tim (?:gia|ton kho|thong tin|thong so)\b|\b(?:bao nhieu|khong)$/.test(value)) {
    return { resolved: true, intent: "PRODUCT_SEARCH" };
  }
  if (/\b(?:nguoi moi|moi choi|loi choi|ngan sach)\b/.test(value)) return { resolved: true, intent: "PADDLE_RECOMMENDATION" };
  if (/swingweight|twistweight|trong luong|do day loi|thong so|chieu dai|chieu rong|can bang/.test(value)) return { resolved: true, intent: "SPEC_EXPLANATION" };
  if (/con hang|het hang|ton kho/.test(value)) return { resolved: true, intent: "PRODUCT_AVAILABILITY" };
  if (/gia bao nhieu|bao nhieu tien|\bgia\b/.test(value)) return { resolved: true, intent: "PRODUCT_PRICE" };
  if (/chi tiet|thong tin san pham|xem san pham/.test(value)) return { resolved: true, intent: "PRODUCT_DETAIL" };
  if (/\b(?:tim|san pham|vot|giay|phu kien)\b|\bduoi \d/.test(value)) return { resolved: true, intent: "PRODUCT_SEARCH" };
  return { resolved: false, intent: "CLARIFICATION" };
};

const ADVISOR_TO_CHATBOT = Object.freeze({
  EXPLAIN_RANK: "FINDER_RESULT_EXPLANATION", COMPARE_ALLOWED: "PRODUCT_COMPARISON",
  EXPLAIN_FACT: "SPEC_EXPLANATION", EXPLAIN_QUESTIONNAIRE: "PADDLE_RECOMMENDATION",
  STATE_LIMITATIONS: "CLARIFICATION", OUT_OF_SCOPE: "OUT_OF_SCOPE",
});

const isCatalogLookup = (message) => {
  const value = normalize(message).replace(/[.!?]+$/, "");
  const tokens = value.match(/[a-z0-9]+/g) || [];
  return /^[a-z0-9][a-z0-9 .\/-]*$/.test(value) && /[a-z]/.test(value) && tokens.length <= 6
    && (tokens.length > 1 || tokens[0]?.length >= 4 || /\d/.test(value));
};

module.exports = { ADVISOR_TO_CHATBOT, isCatalogLookup, routeChatbotIntent };
