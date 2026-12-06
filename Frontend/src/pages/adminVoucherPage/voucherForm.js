const zone = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

export function toVietnamInput(utc) {
  const date = new Date(utc);
  const local = zone.format(date).replace(" ", "T");
  return date.getUTCMilliseconds() ? `${local}.${String(date.getUTCMilliseconds()).padStart(3, "0")}` : local;
}
export const toUtc = (local) => new Date(local + "+07:00").toISOString();
export const voucherStatus = (voucher, now = Date.now()) => {
  if (!voucher.is_active) return "Đã tắt";
  if (now >= Date.parse(voucher.ends_at)) return "Hết hạn";
  return now < Date.parse(voucher.starts_at) ? "Chưa hiệu lực" : "Đang áp dụng";
};

export function voucherPayload(form) {
  const errors = {};
  const code = form.code.trim();
  if (!/^[A-Za-z0-9-]{3,32}$/.test(code)) errors.code = "Dùng 3–32 chữ ASCII, chữ số hoặc dấu gạch ngang.";
  const amount = (key, min, max, optional = false) => {
    const text = form[key];
    if (optional && text === "") return null;
    if (!/^\d+$/.test(text) || Number(text) < min || Number(text) > max) errors[key] = `Nhập số nguyên từ ${min.toLocaleString("vi-VN")} đến ${max.toLocaleString("vi-VN")}.`;
    return Number(text);
  };
  const percent = form.discount_type === "percentage";
  const value = amount("discount_value", 1, percent ? 100 : 9999999999);
  const minimum = amount("minimum_subtotal", 0, 9999999999);
  const cap = percent ? amount("maximum_discount", 1, 9999999999, true) : null;
  const total = amount("total_limit", 1, 4294967295, true);
  const customer = amount("per_customer_limit", 1, 4294967295, true);
  const dates = {};
  for (const key of ["starts_at", "ends_at"]) {
    const parsed = Date.parse(form[key] + "+07:00");
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?$/.test(form[key]) || !Number.isFinite(parsed))
      errors[key] = "Chọn ngày giờ hợp lệ.";
    else dates[key] = toUtc(form[key]);
  }
  if (!errors.starts_at && !errors.ends_at && dates.ends_at <= dates.starts_at) errors.ends_at = "Ngày kết thúc phải sau ngày bắt đầu.";
  return { errors, data: { code: code.toUpperCase(), discount_type: form.discount_type, discount_value: value,
    minimum_subtotal: minimum, maximum_discount: cap, total_limit: total, per_customer_limit: customer, ...dates, is_active: form.is_active } };
}

export function voucherDraft(voucher) {
  if (!voucher) return { code: "", discount_type: "fixed", discount_value: "", minimum_subtotal: "0", maximum_discount: "",
    total_limit: "", per_customer_limit: "", starts_at: "", ends_at: "", is_active: true };
  const numeric = Object.fromEntries(["discount_value", "minimum_subtotal", "maximum_discount", "total_limit", "per_customer_limit"]
    .map((key) => [key, voucher[key] == null ? "" : String(Number(voucher[key]))]));
  return { ...numeric, code: voucher.code, discount_type: voucher.discount_type, is_active: voucher.is_active,
    starts_at: toVietnamInput(voucher.starts_at), ends_at: toVietnamInput(voucher.ends_at) };
}
