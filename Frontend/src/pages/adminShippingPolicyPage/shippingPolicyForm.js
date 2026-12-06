const maxAmount = 9999999999;
const keys = ["flat_fee", "free_shipping_threshold"];

export function policyDraft(policy) {
  return {
    flat_fee: String(Number(policy.flat_fee)),
    free_shipping_threshold: String(Number(policy.free_shipping_threshold)),
    is_active: policy.is_active,
  };
}

export function policyErrors(draft) {
  return Object.fromEntries(keys.filter((key) => !/^\d+$/.test(draft[key]) || Number(draft[key]) > maxAmount)
    .map((key) => [key, "Nhập số nguyên từ 0 đến 9.999.999.999 VNĐ."]));
}
