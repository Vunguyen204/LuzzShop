export function productPricing(product) {
  const price = Number(product.price);
  const oldPrice = Number(product.old_price);
  const isSale = product.price != null && Number.isFinite(price) && price >= 0 &&
    Number.isFinite(oldPrice) && oldPrice > price;
  const savings = isSale ? Math.round((oldPrice - price) * 100) / 100 : 0;
  const discount = isSale ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
  return { price, oldPrice, isSale, discount, savings };
}
