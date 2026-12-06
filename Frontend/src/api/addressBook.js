import { useEffect, useState } from "react";
import http from "./http";
import { apiUrl } from "../config/api";

const endpoint = apiUrl("/api/me/addresses");
export const addressLimit = 5;
export const addressFields = [
  ["full_name", "Họ và tên", "text", "name"],
  ["phone", "Số điện thoại", "tel", "tel"],
  ["address", "Địa chỉ nhận hàng", "textarea", "street-address"],
];
export const recipientFrom = (account) => ({
  full_name: account?.full_name || "",
  phone: account?.phone || "",
  address: account?.address || "",
});

export function useAddressBook(enabled = true) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const { data } = await http.get(endpoint, { signal });
        if (!Array.isArray(data.items)) throw new Error("Invalid address response");
        if (!signal.aborted) setResult({ version, items: data.items });
      } catch {
        if (!signal.aborted) setResult({ version, error: true });
      }
    });
    return () => controller.abort();
  }, [enabled, version]);
  const current = enabled && result?.version === version ? result : null;
  return { items: current?.items ?? [], error: Boolean(current?.error), loading: enabled && !current,
    refresh: () => setVersion((previous) => previous + 1) };
}

export function writeAddress(method, entry, data, signal) {
  const suffix = entry ? `/${entry.address_id}${method === "put" ? "/default" : ""}` : "";
  return http({ method, url: endpoint + suffix, data, signal });
}
