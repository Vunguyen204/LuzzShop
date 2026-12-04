const transitions = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Shipping", "Cancelled"],
  Shipping: ["Completed", "Cancelled"],
};

export const nextOrderStatuses = (status) => transitions[status] ?? [];

const amount = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 2 });
export const historicalMoney = (value) => value == null || value === "" || !Number.isFinite(Number(value)) ? "—" : amount.format(value);
