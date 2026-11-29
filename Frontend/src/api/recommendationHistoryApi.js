import http from "./http";
import { apiUrl } from "../config/api";

const base = apiUrl("/api/recommendation-history");
export const historyPath = "/profile/recommendation-history";
export const isHistoryId = (id) => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
export const listHistory = (page, saved, signal) => http.get(base, { params: { page, ...(saved && { saved: true }) }, signal }).then(({ data }) => data);
export const getHistory = (id, signal) => http.get(`${base}/${id}`, { signal }).then(({ data }) => data);
export const setHistorySaved = (id, saved) => http.put(`${base}/${id}/saved`, { saved }).then(({ data }) => data);
export const deleteHistory = (id) => http.delete(`${base}/${id}`);
export const rerunHistory = (id, key) => http.post(`${base}/${id}/rerun`, {}, { headers: { "Idempotency-Key": key } }).then(({ data }) => data);
