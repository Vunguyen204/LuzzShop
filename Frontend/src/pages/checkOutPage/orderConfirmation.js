import { hasShippingBreakdown } from "./shippingQuote.js";

export function orderConfirmation(data) {
  const id = String(data?.order_id ?? "");
  const amount = String(data?.total_amount ?? "");
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) ||
      !/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isFinite(Number(amount))) return null;
  const confirmation = { orderId: id, totalAmount: Number(amount) };
  if (hasShippingBreakdown(data)) {
    const { subtotal, discount_amount, shipping_fee, total_amount } = data;
    confirmation.breakdown = { subtotal, discount_amount, shipping_fee, total_amount };
    if (data.voucher_code) confirmation.breakdown.voucher_code = data.voucher_code;
  }
  return confirmation;
}
