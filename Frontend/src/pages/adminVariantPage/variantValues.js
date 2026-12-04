export function sizeLabel(size) {
  return !size || size === "<>" ? "Không áp dụng" : size;
}

export function variantImage(path, brand) {
  if (!path || /^(?:\/|https?:|data:|blob:)/i.test(path) || !brand) return path;
  return `/uploads/products/${brand}/${path}`;
}
