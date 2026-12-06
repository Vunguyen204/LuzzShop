const amount = (value) => typeof value === "string" || typeof value === "number"
  ? /^\d+(?:\.\d{1,2})?$/.test(String(value)) && Number(value) <= 9999999999.99
  : false;
const vnd = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
export const shippingMoney = (value) => `${vnd.format(Number(value))}đ`;

export function hasShippingBreakdown(order) {
  return ["subtotal", "discount_amount", "shipping_fee", "total_amount"].every((key) => amount(order?.[key]));
}

export function isShippingQuote(quote) {
  return hasShippingBreakdown(quote) && amount(quote.free_shipping_threshold)
    && quote.shipping_scope === "VN" && Number.isSafeInteger(quote.shipping_policy_version)
    && quote.shipping_policy_version > 0 && typeof quote.quote_fingerprint === "string"
    && /^[a-f0-9]{64}$/.test(quote.quote_fingerprint);
}

export function shippingError(error) {
  const { status, data } = error.response ?? {};
  if (status === 409 && data?.code === "SHIPPING_QUOTE_CHANGED" && isShippingQuote(data.quote)) {
    return { quote: data.quote };
  }
  return {
    message: data?.message,
    addressUnavailable: status === 404,
    refreshQuote: status === 400 || status === 503 || ["SHIPPING_QUOTE_CHANGED", "VOUCHER_UNAVAILABLE", "VOUCHER_CUSTOMER_REQUIRED"].includes(data?.code),
  };
}

export function voucherIncrease(quote) {
  if (!quote?.voucher_code || !quote.loses_free_shipping || !amount(quote.total_without_voucher) || !amount(quote.total_amount)) return 0;
  return Math.max(0, Math.round(Number(quote.total_amount) * 100) - Math.round(Number(quote.total_without_voucher) * 100)) / 100;
}

export function freeShippingRemaining(quote) {
  const cents = (value) => Math.round(Number(value) * 100);
  return Math.max(0, cents(quote.free_shipping_threshold) - cents(quote.subtotal) + cents(quote.discount_amount)) / 100;
}
