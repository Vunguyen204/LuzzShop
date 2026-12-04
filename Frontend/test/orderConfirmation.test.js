import assert from "node:assert/strict";
import test from "node:test";
import { orderConfirmation } from "../src/pages/checkOutPage/orderConfirmation.js";

test("accepts an order ID and total from the create or retry response", () => {
  assert.deepEqual(orderConfirmation({ order_id: 9001, total_amount: "193000.25" }), { orderId: "9001", totalAmount: 193000.25 });
  assert.deepEqual(orderConfirmation({ order_id: "9001", total_amount: 193000 }), { orderId: "9001", totalAmount: 193000 });
});

test("rejects incomplete or malformed order confirmations", () => {
  for (const data of [null, {}, { order_id: 1 }, { order_id: 1, total_amount: null },
    { order_id: 0, total_amount: 10 }, { order_id: 1, total_amount: -10 }, { order_id: 1, total_amount: false }]) {
    assert.equal(orderConfirmation(data), null);
  }
});
