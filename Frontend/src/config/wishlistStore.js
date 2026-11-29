export const createWishlistStore = (fetchItems) => {
  const listeners = new Set();
  let snapshot = { scope: null, items: null, failed: false };
  let inFlight;
  const publish = (scope, items, failed = false) => {
    snapshot = { scope, items, failed };
    listeners.forEach((notify) => notify());
  };
  const select = (scope) => {
    if (snapshot.scope === scope) return;
    inFlight = undefined;
    publish(scope, null);
  };
  const load = (scope, userId, refresh = false) => {
    select(scope);
    if (!scope) return Promise.resolve([]);
    if (inFlight && !refresh) return inFlight;
    if (snapshot.items && !refresh) return Promise.resolve(snapshot.items);
    const pending = Promise.resolve().then(() => fetchItems(userId)).then((items) => {
      if (inFlight === pending) publish(scope, items);
      return items;
    }).catch((error) => {
      if (inFlight === pending) publish(scope, snapshot.items, true);
      throw error;
    }).finally(() => {
      if (inFlight === pending) inFlight = undefined;
    });
    inFlight = pending;
    return pending;
  };
  return {
    select, load, snapshot: () => snapshot,
    replace(scope, items) {
      if (snapshot.scope === scope) publish(scope, items);
    },
    subscribe(notify) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
  };
};
