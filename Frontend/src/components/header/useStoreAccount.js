import { useSyncExternalStore } from "react";

function subscribe(notify) {
  window.addEventListener("authUpdated", notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener("authUpdated", notify);
    window.removeEventListener("storage", notify);
  };
}

const readUser = () => localStorage.getItem("token") ? localStorage.getItem("user") : null;

export function useStoreAccount() {
  const raw = useSyncExternalStore(subscribe, readUser);
  try { return JSON.parse(raw); } catch { return null; }
}
