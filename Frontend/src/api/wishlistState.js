import { useEffect, useSyncExternalStore } from "react";
import http from "./http";
import { apiUrl } from "../config/api";
import { createWishlistStore } from "../config/wishlistStore";

const url = apiUrl("/api/wishlist");
const store = createWishlistStore((id) => http.get(`${url}/${id}`).then(({ data }) => data));
const empty = [];
const readAccount = () => {
  const token = localStorage.getItem("token");
  try {
    const userId = Number(JSON.parse(localStorage.getItem("user"))?.user_id);
    if (token && Number.isSafeInteger(userId) && userId > 0) return { userId, scope: `${userId}:${token}` };
  } catch { /* Invalid local account data is treated as a guest session. */ }
  return { userId: null, scope: null };
};
const readScope = () => readAccount().scope;
const subscribeAccount = (notify) => {
  const update = () => { store.select(readScope()); notify(); };
  window.addEventListener("storage", update);
  window.addEventListener("authUpdated", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("authUpdated", update);
  };
};

export function useWishlistCount() {
  const scope = useSyncExternalStore(subscribeAccount, readScope);
  const state = useSyncExternalStore(store.subscribe, store.snapshot);
  return scope && state.scope === scope && Array.isArray(state.items) ? state.items.length : 0;
}

export const useWishlist = () => {
  const scope = useSyncExternalStore(subscribeAccount, readScope);
  const state = useSyncExternalStore(store.subscribe, store.snapshot);
  useEffect(() => {
    const account = readAccount();
    if (account.scope === scope) void store.load(scope, account.userId).catch(() => undefined);
  }, [scope]);
  const ready = !scope || (state.scope === scope && Array.isArray(state.items));
  return { items: ready && scope ? state.items : empty, signedIn: Boolean(scope), ready, failed: Boolean(scope) && state.scope === scope && state.failed };
};

export const reloadWishlist = () => {
  const { scope, userId } = readAccount();
  return store.load(scope, userId);
};

export const updateWishlist = async (productId, liked) => {
  const { scope, userId } = readAccount();
  if (!scope) throw new Error("Authentication required");
  if (liked) await http.post(url, { user_id: userId, product_id: productId });
  else await http.delete(`${url}/${userId}/${productId}`);
  if (readScope() === scope) {
    const current = store.snapshot();
    if (!liked && current.scope === scope && current.items) {
      store.replace(scope, current.items.filter((item) => Number(item.product_id) !== Number(productId)));
    }
    await store.load(scope, userId, true);
  }
};
