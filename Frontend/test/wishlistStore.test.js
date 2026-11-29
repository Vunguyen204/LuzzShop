import test from "node:test";
import assert from "node:assert/strict";
import { createWishlistStore } from "../src/config/wishlistStore.js";

test("deduplicates concurrent consumers and refreshes after a mutation", async () => {
  let calls = 0;
  const store = createWishlistStore(async () => [{ product_id: ++calls }]);
  const first = store.load("account-a", 1);
  assert.equal(store.load("account-a", 1), first);
  await first;
  await store.load("account-a", 1);
  assert.equal(calls, 1);
  await store.load("account-a", 1, true);
  assert.equal(store.snapshot().items[0].product_id, 2);
});

test("late responses cannot populate another account or a logged-out session", async () => {
  let finish;
  const store = createWishlistStore((id) => id === 1
    ? new Promise((resolve) => { finish = resolve; })
    : Promise.resolve([{ product_id: 2 }]));
  const old = store.load("account-a", 1);
  await Promise.resolve();
  await store.load("account-b", 2);
  finish([{ product_id: 1 }]);
  await old;
  assert.deepEqual(store.snapshot().items, [{ product_id: 2 }]);
  store.select(null);
  assert.equal(store.snapshot().items, null);
});

test("load failure is recoverable", async () => {
  let fail = true;
  const store = createWishlistStore(async () => {
    if (fail) throw Error("offline");
    return [];
  });
  await assert.rejects(store.load("account-a", 1));
  assert.equal(store.snapshot().failed, true);
  fail = false;
  await store.load("account-a", 1);
  assert.deepEqual(store.snapshot().items, []);
});
