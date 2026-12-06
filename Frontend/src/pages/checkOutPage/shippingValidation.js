export function shippingErrors(fields) {
  const { full_name, phone, address, note } = fields;
  const errors = {};
  const nameLength = full_name.trim().length;
  const addressLength = address.trim().length;
  if (nameLength < 2 || nameLength > 100) errors.full_name = "Nhập họ và tên từ 2 đến 100 ký tự.";
  if (!/^\+?[0-9][0-9 .()-]{7,19}$/.test(phone.trim()) || phone.trim().length > 20) errors.phone = "Nhập số điện thoại hợp lệ.";
  if (addressLength < 10 || addressLength > 1000) errors.address = "Nhập địa chỉ từ 10 đến 1000 ký tự.";
  if (note.trim().length > 2000) errors.note = "Ghi chú không được vượt quá 2000 ký tự.";
  return errors;
}
