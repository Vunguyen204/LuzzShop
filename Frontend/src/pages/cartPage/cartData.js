import { productPricing } from "../../config/productPricing.js";

export const cartKey = (item) => `${item.product_id}-${item.variant_id || "no-variant"}`;

export function decodeCart(raw) {
  const cart = JSON.parse(raw);
  if (cart === null) return [];
  if (!Array.isArray(cart) || cart.some((item) => !item || typeof item !== "object" || Array.isArray(item))) {
    throw new TypeError("Invalid cart");
  }
  return cart;
}

export function cartQuantityIssue(item, value) {
  const stock = Number(item.stock ?? 0);
  const quantity = Number(value);
  if (!Number.isSafeInteger(stock) || stock <= 0) return "stock";
  if (!Number.isSafeInteger(quantity) || quantity < 1) return "quantity";
  if (quantity > stock) return "limit";
  return null;
}

export function cartSummary(items) {
  let count = 0;
  let total = 0;
  let savings = 0;
  let completeTotal = true;
  let valid = items.length > 0;
  const variants = new Set();

  for (const item of items) {
    const quantity = Number(item.quantity);
    const productId = Number(item.product_id);
    const variantId = Number(item.variant_id);
    const { price, savings: unitSavings } = productPricing(item);
    const validQuantity = Number.isSafeInteger(quantity) && quantity > 0;
    const validPrice = item.price != null && String(item.price).trim() !== "" && Number.isFinite(price) && price >= 0;
    if (validQuantity) count += quantity;
    if (validQuantity && validPrice) {
      total += price * quantity;
      savings += unitSavings * quantity;
    } else completeTotal = false;
    // Checkout verifies live stock. A legacy cart can have no local stock snapshot.
    const validStock = item.stock == null || cartQuantityIssue(item, quantity) === null;
    if (!validQuantity || !validPrice || !validStock || !Number.isSafeInteger(productId) || productId < 1 ||
        !Number.isSafeInteger(variantId) || variantId < 1 || variants.has(variantId)) valid = false;
    variants.add(variantId);
  }
  completeTotal &&= Number.isFinite(total);
  return { count, total: completeTotal ? total : null, savings: completeTotal ? savings : 0, valid: valid && completeTotal };
}
