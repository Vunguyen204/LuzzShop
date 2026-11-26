export const DEFAULT_API_BASE_URL = "http://localhost:5000";

export const normalizeApiBaseUrl = (value = DEFAULT_API_BASE_URL) => {
  const normalized = String(value || DEFAULT_API_BASE_URL).trim().replace(/\/+$/, "");
  return normalized.replace(/\/api$/i, "") || DEFAULT_API_BASE_URL;
};

export const joinApiUrl = (baseUrl, path = "") => {
  const base = normalizeApiBaseUrl(baseUrl);
  const suffix = String(path || "").trim().replace(/^\/+/, "");
  return suffix ? `${base}/${suffix}` : base;
};

const configuredBaseUrl = import.meta.env?.VITE_API_BASE_URL;

export const API_BASE_URL = normalizeApiBaseUrl(configuredBaseUrl);
export const apiUrl = (path = "") => joinApiUrl(API_BASE_URL, path);

export const assetUrl = (path, fallback = "") => {
  if (path === null || path === undefined || path === "") return fallback;
  const value = String(path).trim();
  if (/^(?:https?:)?\/\//i.test(value) || /^(?:data|blob):/i.test(value)) return value;
  return apiUrl(value);
};
