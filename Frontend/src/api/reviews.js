import { useEffect, useState } from "react";
import axios from "axios";
import { apiUrl } from "../config/api";

export const reviewPath = (id) => `/api/products/${id}/reviews`;
export const adminReviewsPath = "/api/admin/product-reviews";
export const reviewDate = (value) => new Date(value).toLocaleDateString("vi-VN");

export function reviewRequest(method, path, { auth = false, signal, data } = {}) {
  return axios({
    method, url: apiUrl(path), signal, data,
    headers: auth ? { Authorization: `Bearer ${localStorage.getItem("token")}` } : undefined,
  });
}

export function useReviews(path, auth = false) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const { data } = await reviewRequest("get", path, { auth, signal });
        if (!signal.aborted) setResult({ path, version, data });
      } catch {
        if (!signal.aborted) setResult({ path, version, error: true });
      }
    });
    return () => controller.abort();
  }, [path, auth, version]);
  const current = result?.path === path && result?.version === version ? result : null;
  return { data: current?.data, error: current?.error, loading: Boolean(path && !current),
    refresh: () => setVersion((previous) => previous + 1) };
}
