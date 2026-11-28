import http from "./http";
import { apiUrl } from "../config/api";

const BASE_URL = apiUrl("/api/chatbot");
const ownerHeaders = (ownerToken) => ownerToken ? { "X-Chat-Session-Owner": ownerToken } : {};

export const sendChatbotMessage = async (payload, { ownerToken, signal, timeout = 15_000 } = {}) => {
  const response = await http.post(`${BASE_URL}/messages`, payload, { headers: ownerHeaders(ownerToken), signal, timeout });
  return response.data;
};
export const resetChatbotSession = async (sessionId, { ownerToken, signal, timeout = 10_000 } = {}) => {
  const response = await http.post(`${BASE_URL}/sessions/${encodeURIComponent(sessionId)}/reset`, {}, { headers: ownerHeaders(ownerToken), signal, timeout });
  return response.data;
};
