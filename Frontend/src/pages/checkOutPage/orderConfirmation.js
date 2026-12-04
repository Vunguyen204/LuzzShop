export function orderConfirmation(data) {
  const id = String(data?.order_id ?? "");
  const amount = String(data?.total_amount ?? "");
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) ||
      !/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isFinite(Number(amount))) return null;
  return { orderId: id, totalAmount: Number(amount) };
}
