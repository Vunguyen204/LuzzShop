import http from "./http";
import { apiUrl } from "../config/api";

export const trackRecommendationEvent = async (payload, { signal, timeout = 5_000 } = {}) => {
  const response = await http.post(apiUrl("/api/paddle-finder/analytics/events"), payload, { signal, timeout });
  return response.data;
};

export const getRecommendationAnalytics = async (params, { signal, timeout = 12_000 } = {}) => {
  const response = await http.get(apiUrl("/api/admin/recommendation-analytics"), { params, signal, timeout });
  return response.data;
};
