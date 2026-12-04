import assert from "node:assert/strict";
import test from "node:test";
import { historicalMoney, nextOrderStatuses } from "../src/pages/adminOrderPage/orderDetailValues.js";

test("matches the Admin status transition map and leaves terminal states closed", () => {
  assert.deepEqual(nextOrderStatuses("Pending"), ["Confirmed", "Cancelled"]);
  assert.deepEqual(nextOrderStatuses("Confirmed"), ["Shipping", "Cancelled"]);
  assert.deepEqual(nextOrderStatuses("Shipping"), ["Completed", "Cancelled"]);
  for (const status of ["Completed", "Cancelled", undefined]) assert.deepEqual(nextOrderStatuses(status), []);
});

test("keeps historical fractional amounts and distinguishes missing values from zero", () => {
  assert.match(historicalMoney("250001.10"), /250\.001,1\s₫/);
  assert.match(historicalMoney(0), /^0\s₫$/);
  assert.equal(historicalMoney(null), "—");
});
