import assert from "node:assert/strict";
import test from "node:test";
import { nextHistoryAttempt } from "../src/config/historyAttempt.js";

test("Finder keeps the request key on retry and rotates it for edited and new attempts", () => {
  let index = 0;
  const next = () => String(++index);
  const payload = { answers: { budget_vnd: 4_000_000 }, top_k: 3 };
  const initial = nextHistoryAttempt(null, payload, next);
  assert.equal(nextHistoryAttempt(initial, structuredClone(payload), next), initial);
  assert.equal(nextHistoryAttempt(initial, { ...payload, top_k: 4 }, next).key, "2");
  assert.equal(nextHistoryAttempt(null, payload, next).key, "3");
});
