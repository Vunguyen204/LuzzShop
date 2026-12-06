const codePattern = /^[A-Z0-9-]{3,32}$/;

function normalizeCode(value) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!/^[a-zA-Z0-9-]{3,32}$/.test(trimmed)) return null;
  const code = trimmed.toUpperCase();
  return codePattern.test(code) ? code : null;
}

function voucherError(customerRequired = false) {
  return Object.assign(new Error(customerRequired
    ? "Vui lòng đăng nhập bằng tài khoản khách hàng để dùng mã giảm giá."
    : "Mã giảm giá không khả dụng hoặc đơn hàng chưa đủ điều kiện. Vui lòng kiểm tra hoặc gỡ mã."), {
    status: customerRequired ? 403 : 422,
    publicCode: customerRequired ? "VOUCHER_CUSTOMER_REQUIRED" : "VOUCHER_UNAVAILABLE",
  });
}

async function resolveVoucher(connection, input, user, subtotal, locking) {
  if (input === undefined || input === null || input === "") return null;
  if (Number(user?.role_id) !== 2) throw voucherError(true);
  const code = normalizeCode(input);
  if (!code) throw voucherError();
  const [[voucher]] = await connection.execute(
    "SELECT * FROM vouchers WHERE code = ?" + (locking ? " FOR UPDATE" : ""), [code],
  );
  if (!voucher) throw voucherError();
  // Evaluate the clock after acquiring the voucher row, including time spent waiting.
  const [[{ usable }]] = await connection.execute(
    "SELECT is_active AND starts_at <= UTC_TIMESTAMP(3) AND ends_at > UTC_TIMESTAMP(3) AS usable FROM vouchers WHERE voucher_id = ?" +
      (locking ? " FOR UPDATE" : ""),
    [voucher.voucher_id],
  );
  if (!usable || subtotal < Number(voucher.minimum_subtotal) * 100) throw voucherError();

  const [[{ total, customer }]] = await connection.execute(
    `SELECT COUNT(*) AS total, COUNT(CASE WHEN user_id = ? THEN 1 END) AS customer
     FROM voucher_redemptions WHERE voucher_id = ?${locking ? " LOCK IN SHARE MODE" : ""}`,
    [user.user_id, voucher.voucher_id],
  );
  if ((voucher.total_limit !== null && total >= voucher.total_limit) ||
      (voucher.per_customer_limit !== null && customer >= voucher.per_customer_limit)) throw voucherError();

  const wholeVnd = voucher.discount_type === "fixed" ? Number(voucher.discount_value)
    : Math.floor(subtotal * Number(voucher.discount_value) / 10000);
  const capped = voucher.maximum_discount === null ? wholeVnd : Math.min(wholeVnd, Number(voucher.maximum_discount));
  return { id: voucher.voucher_id, code, version: voucher.version, discount: Math.min(Math.floor(subtotal / 100), capped) * 100 };
}

module.exports = { normalizeCode, resolveVoucher };
