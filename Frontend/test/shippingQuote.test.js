import test from "node:test";
import assert from "node:assert/strict";
import {
  freeShippingRemaining, hasShippingBreakdown, isShippingQuote, shippingError,
} from "../src/pages/checkOutPage/shippingQuote.js";
import { orderConfirmation } from "../src/pages/checkOutPage/orderConfirmation.js";
import { policyDraft, policyErrors } from "../src/pages/adminShippingPolicyPage/shippingPolicyForm.js";

const quote = {
  subtotal: "2999999.00",
  discount_amount: "0.00",
  shipping_fee: "30000.00",
  total_amount: "3029999.00",
  free_shipping_threshold: "3000000.00",
  shipping_scope: "VN",
  shipping_policy_version: 1,
  quote_fingerprint: "a".repeat(64),
};

test("shipping quotes require the API breakdown, scope, version and fingerprint", () => {
  assert.ok(isShippingQuote(quote));
  for (const patch of [{ shipping_fee: null }, { subtotal: "" }, { shipping_scope: "US" },
    { shipping_policy_version: 0 }, { quote_fingerprint: "" }, { free_shipping_threshold: "-1" }]) {
    assert.equal(isShippingQuote({ ...quote, ...patch }), false);
  }
  assert.equal(freeShippingRemaining(quote), 1);
  assert.equal(freeShippingRemaining({ ...quote, subtotal: "3000001.00" }), 0);
  assert.equal(freeShippingRemaining({ ...quote, subtotal: "3000001.00", discount_amount: "1.02" }), 0.02);
});

test("only the documented 409 requires accepting a replacement quote", () => {
  const failure = (status, data) => shippingError({ response: { status, data } });
  assert.deepEqual(failure(409, { code: "SHIPPING_QUOTE_CHANGED", quote }), { quote });
  assert.equal(failure(409, { code: "OTHER", quote }).quote, undefined);
  assert.equal(failure(409, { code: "SHIPPING_QUOTE_CHANGED" }).refreshQuote, true);
  assert.equal(failure(503, { message: "Không khả dụng" }).refreshQuote, true);
  assert.equal(failure(400, { message: "Không đủ tồn kho" }).refreshQuote, true);
  assert.equal(failure(404, {}).addressUnavailable, true);
  assert.equal(failure(401, {}).addressUnavailable, false);
  assert.equal(shippingError(new Error("Network")).refreshQuote, false);
});

test("new order confirmations retain the saved breakdown, legacy NULL fees stay unknown", () => {
  const order = orderConfirmation({ ...quote, order_id: 5 });
  assert.equal(order.totalAmount, 3029999);
  assert.equal(order.breakdown.shipping_fee, "30000.00");
  const legacy = { order_id: 6, total_amount: "123.45", subtotal: null, discount_amount: null, shipping_fee: null };
  assert.equal(hasShippingBreakdown(legacy), false);
  assert.deepEqual(orderConfirmation(legacy), { orderId: "6", totalAmount: 123.45 });
  assert.ok(hasShippingBreakdown({ ...quote, shipping_fee: "0.00" }));
});

test("policy form reads DECIMAL values and validates non-negative whole VND within range", () => {
  const draft = policyDraft({ flat_fee: "30000.00", free_shipping_threshold: "3000000.00", is_active: true });
  assert.deepEqual(draft, { flat_fee: "30000", free_shipping_threshold: "3000000", is_active: true });
  assert.deepEqual(policyErrors({ ...draft, flat_fee: "0", free_shipping_threshold: "9999999999" }), {});
  for (const flat_fee of ["", "-1", "0.01", "1e5", "10000000000"]) {
    assert.ok(policyErrors({ ...draft, flat_fee }).flat_fee);
  }
});
