const phonePattern = /^\+?[0-9][0-9 .()-]{7,19}$/;

function validateRecipient(body) {
  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  if (fullName.length < 2 || fullName.length > 100) {
    return { field: "full_name", error: "Họ tên người nhận phải có từ 2 đến 100 ký tự." };
  }
  if (!phonePattern.test(phone) || phone.length > 20) {
    return { field: "phone", error: "Số điện thoại người nhận không hợp lệ." };
  }
  if (address.length < 10 || address.length > 1000) {
    return { field: "address", error: "Địa chỉ giao hàng phải có từ 10 đến 1000 ký tự." };
  }
  return { fullName, phone, address };
}

const addressIdOf = (value) => {
  if (typeof value !== "number" && (typeof value !== "string" || !/^[1-9]\d*$/.test(value))) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
};

module.exports = { validateRecipient, addressIdOf };
