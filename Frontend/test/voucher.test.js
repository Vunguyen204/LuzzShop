import test from "node:test";
import assert from "node:assert/strict";
import { voucherDraft, voucherPayload, voucherStatus } from "../src/pages/adminVoucherPage/voucherForm.js";
import { shippingError, voucherIncrease } from "../src/pages/checkOutPage/shippingQuote.js";
import { orderConfirmation } from "../src/pages/checkOutPage/orderConfirmation.js";

test("voucher UTC values round trip through Vietnam form including milliseconds", () => {
  const voucher = { code: "A-1", discount_type: "percentage", discount_value: "15.00", minimum_subtotal: "0.00",
    maximum_discount: null, total_limit: null, per_customer_limit: 1, is_active: true,
    starts_at: "2026-11-01T20:00:00.123Z", ends_at: "2026-11-02T20:00:00.000Z" };
  const draft = voucherDraft(voucher);
  assert.equal(draft.starts_at, "2026-11-02T03:00:00.123");
  const { data, errors } = voucherPayload(draft);
  assert.deepEqual(errors, {});
  assert.equal(data.starts_at, voucher.starts_at);
  assert.equal(data.ends_at, voucher.ends_at);
  assert.equal(data.total_limit, null);
  assert.equal(voucherStatus(voucher, Date.parse(voucher.starts_at) - 1), "Chưa hiệu lực");
  assert.equal(voucherStatus(voucher, Date.parse(voucher.starts_at)), "Đang áp dụng");
  assert.equal(voucherStatus(voucher, Date.parse(voucher.ends_at)), "Hết hạn");
  assert.equal(voucherStatus({ ...voucher, is_active: false }), "Đã tắt");
});

test("voucher validation blocks malformed code, fraction, zero limit and reversed dates", () => {
  const form = { ...voucherDraft(), code: "MÃ-1", discount_value: "1.5", total_limit: "0",
    starts_at: "2026-11-02T03:00", ends_at: "2026-11-01T03:00" };
  assert.deepEqual(Object.keys(voucherPayload(form).errors), ["code", "discount_value", "total_limit", "ends_at"]);
});

test("voucher warning and snapshot use saved API values and unavailable voucher invalidates quote", () => {
  const api = { voucher_code: "SAVE10", loses_free_shipping: true, total_without_voucher: "3000000.00",
    total_amount: "3020000.00", subtotal: "3000000.00", shipping_fee: "30000.00", discount_amount: "10000.00" };
  assert.equal(voucherIncrease(api), 20000);
  assert.equal(voucherIncrease({ ...api, total_amount: "2950000.00" }), 0);
  assert.equal(orderConfirmation({ ...api, order_id: 1 }).breakdown.voucher_code, "SAVE10");
  assert.equal(shippingError({ response: { status: 422, data: { code: "VOUCHER_UNAVAILABLE" } } }).refreshQuote, true);
});
