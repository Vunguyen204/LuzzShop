const { createHmac } = require("node:crypto");

const maxAmount = 9999999999;
const maxCents = 999999999999;
const domesticScope = "VN";

function priceToCents(value) {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
}

const centsToDecimal = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;

async function readPolicy(connection, lock = "") {
  const [[row]] = await connection.query(
    "SELECT flat_fee, free_shipping_threshold, is_active, version, updated_at FROM shipping_policy WHERE policy_id = 1" + lock,
  );
  if (!row) return null;
  return { ...row, is_active: Boolean(row.is_active) };
}

function shippingQuote(policy, items, { owner, addressId, shipping, note, voucher }) {
  if (!policy?.is_active) {
    throw Object.assign(new Error("Chính sách vận chuyển hiện không khả dụng."), { status: 503 });
  }
  const subtotal = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const discount = voucher?.discount ?? 0;
  const threshold = priceToCents(policy.free_shipping_threshold);
  const fee = subtotal - discount >= threshold ? 0 : priceToCents(policy.flat_fee);
  const total = subtotal - discount + fee;
  if (!Number.isSafeInteger(total) || total > maxCents) {
    throw Object.assign(new Error("Tổng tiền đơn hàng vượt giới hạn."), { status: 400 });
  }
  const quote = {
    subtotal: centsToDecimal(subtotal),
    discount_amount: centsToDecimal(discount),
    shipping_fee: centsToDecimal(fee),
    total_amount: centsToDecimal(total),
    shipping_scope: domesticScope,
    shipping_policy_version: policy.version,
    free_shipping_threshold: policy.free_shipping_threshold,
  };
  const canonical = [
    "shipping-quote-v1", quote.shipping_scope, owner, addressId,
    [shipping.fullName, shipping.phone, shipping.address], note,
    items.map(({ product_id, variant_id, quantity, priceCents }) => [product_id, variant_id, quantity, priceCents]),
    quote.shipping_policy_version, quote.subtotal, quote.discount_amount, quote.shipping_fee,
    quote.total_amount, quote.free_shipping_threshold,
  ];
  if (voucher) {
    const feeWithoutVoucher = subtotal >= threshold ? 0 : priceToCents(policy.flat_fee);
    Object.assign(quote, {
      voucher_code: voucher.code,
      voucher_version: voucher.version,
      loses_free_shipping: feeWithoutVoucher === 0 && fee > 0,
      total_without_voucher: centsToDecimal(subtotal + feeWithoutVoucher),
    });
    canonical.push(voucher.id, voucher.code, voucher.version);
  }
  quote.quote_fingerprint = createHmac("sha256", process.env.JWT_SECRET)
    .update(JSON.stringify(canonical)).digest("hex");
  return quote;
}

module.exports = { domesticScope, maxAmount, maxCents, priceToCents, centsToDecimal, readPolicy, shippingQuote };
