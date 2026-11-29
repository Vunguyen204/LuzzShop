import axios from "./http";
import { apiUrl } from "../config/api";

export const getPaddleRecommendations = async (payload, { signal, timeout = 15_000, historyKey } = {}) => {
  const headers = historyKey ? { "Idempotency-Key": historyKey } : undefined;
  const response = await axios.post(apiUrl("/api/paddle-finder/recommendations"), payload, { signal, timeout, headers });
  return response.data;
};

export const askPaddleAdvisor = async (payload, { signal, timeout = 18_000 } = {}) => {
  const response = await axios.post(apiUrl("/api/paddle-finder/advisor"), payload, { signal, timeout });
  return response.data;
};
