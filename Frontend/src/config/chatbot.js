export const CHATBOT_UI_ENABLED = import.meta.env?.VITE_CHATBOT_ENABLED === "true";
export const FINDER_ADVISOR_UI_ENABLED = import.meta.env?.VITE_FINDER_ADVISOR_ENABLED === "true";

export const CHATBOT_STORAGE_KEYS = Object.freeze({ sessionId: "luzzshop.chatbot.session", ownerToken: "luzzshop.chatbot.owner" });
export const CHATBOT_QUICK_REPLIES = Object.freeze([
  "Tìm vợt Pickleball đang còn hàng",
  "Tư vấn chọn vợt cho tôi",
  "Bạn có thể hỗ trợ những gì?",
]);

export const readChatSession = (storage = globalThis.sessionStorage) => {
  if (!storage) return { sessionId: null, ownerToken: null };
  return { sessionId: storage.getItem(CHATBOT_STORAGE_KEYS.sessionId), ownerToken: storage.getItem(CHATBOT_STORAGE_KEYS.ownerToken) };
};
export const writeChatSession = ({ sessionId, ownerToken }, storage = globalThis.sessionStorage) => {
  if (!storage || !sessionId || !ownerToken) return;
  storage.setItem(CHATBOT_STORAGE_KEYS.sessionId, sessionId); storage.setItem(CHATBOT_STORAGE_KEYS.ownerToken, ownerToken);
};
export const clearChatSession = (storage = globalThis.sessionStorage) => {
  if (!storage) return; storage.removeItem(CHATBOT_STORAGE_KEYS.sessionId); storage.removeItem(CHATBOT_STORAGE_KEYS.ownerToken);
};
export const finderProgress = (response) => {
  if (response?.intent !== "PADDLE_RECOMMENDATION") return null;
  const missing = Array.isArray(response.required_fields) ? response.required_fields.length : 0;
  return { completed: Math.max(0, 6 - missing), total: 6 };
};
export const normalizeSuggestions = (items) => (Array.isArray(items) ? items : []).map((item, index) => typeof item === "string" ? { id: `suggestion-${index}`, text: item } : item).filter((item) => item?.text);
export const nextChatView = (action) => ({ open: "open", minimize: "minimized", close: "closed" }[action] || "closed");
export const canSubmitChat = (draft, loading) => !loading && Boolean(String(draft || "").trim());
export const safeProductPath = (product) => {
  const slug = String(product?.slug || "").trim().toLowerCase();
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? `/products/${slug}` : "/products";
};

export const chatbotErrorMessage = (error) => {
  const code = error?.response?.data?.code || error?.response?.data?.error?.code;
  if (code === "SESSION_EXPIRED" || code === "SESSION_OWNERSHIP_MISMATCH") return { code, message: "Phiên trò chuyện đã hết hạn. Hãy bắt đầu phiên mới." };
  if (code === "CHAT_RATE_LIMITED" || code === "LOCAL_QUEUE_FULL") return { code, message: "Trợ lý đang bận. Vui lòng chờ một chút rồi thử lại." };
  if (code === "CHATBOT_DISABLED") return { code, message: "Trợ lý trực tuyến hiện chưa được bật." };
  if (code === "CONTEXT_CHANGED") return { code, message: "Kết quả tư vấn đã thay đổi. Hãy làm mới kết quả trước khi hỏi tiếp." };
  if (error?.code === "ECONNABORTED") return { code: "TIMEOUT", message: "Yêu cầu đã quá thời gian chờ. Vui lòng thử lại." };
  return { code: "NETWORK_ERROR", message: "Không thể kết nối trợ lý lúc này. Vui lòng thử lại." };
};
