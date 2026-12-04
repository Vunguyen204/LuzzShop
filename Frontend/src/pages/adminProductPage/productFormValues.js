const decimal = /^(-?\d+)(?:[.,](\d+))?$/;

export function displayPrice(value) {
  const parts = decimal.exec(value);
  if (!parts) return value;
  const integer = parts[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fraction = parts[2]?.replace(/0+$/, "");
  return fraction ? `${integer},${fraction}` : integer;
}

export function priceError(value, original, required) {
  if (!value) return required ? "Nhập giá bán." : "";
  const parts = decimal.exec(value);
  if (!parts) return "Nhập giá bằng số, không có dấu phân cách hàng nghìn.";
  if (parts[2]?.length > 2 && value !== original) return "Bỏ dấu phân cách hàng nghìn, ví dụ 460000.";
  if (/[1-9]/.test(parts[2] ?? "") && value !== original) return "Nhập giá theo đơn vị đồng (số nguyên).";
  return "";
}
