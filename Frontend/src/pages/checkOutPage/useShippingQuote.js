import { useEffect, useState } from "react";
import http from "../../api/http";
import { apiUrl } from "../../config/api";
import { isShippingQuote } from "./shippingQuote";

export function useShippingQuote(input) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [activeInput, setActiveInput] = useState(input);
  if (activeInput !== input) {
    setActiveInput(input);
    setResult(null);
  }
  useEffect(() => {
    if (!input) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const { data } = await http.post(apiUrl("/api/orders/shipping-quote"), JSON.parse(input).payload, { signal });
        if (!isShippingQuote(data)) throw new Error("Invalid shipping quote");
        if (!signal.aborted) setResult({ input, revision, quote: data });
      } catch (error) {
        if (!signal.aborted) setResult({ input, revision,
          error: error.response?.data?.message || "Không thể lấy báo giá vận chuyển. Vui lòng thử lại." });
      }
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [input, revision]);

  const current = input && result?.input === input && result.revision === revision ? result : null;
  return {
    quote: current?.quote,
    error: current?.error,
    changedFrom: current?.changedFrom,
    loading: Boolean(input && !current),
    retry: () => setRevision((value) => value + 1),
    replace: (quote, changedFrom) => setResult({ input, revision, quote, changedFrom }),
    accept: () => setResult({ input, revision, quote: current?.quote }),
    reject: (error) => setResult({ input, revision, error }),
  };
}
