export const orderStatuses = {
  Pending: "Chờ xử lý",
  Confirmed: "Đã xác nhận",
  Shipping: "Đang giao",
  Completed: "Hoàn thành",
  Cancelled: "Đã hủy",
};

export function orderTimestamp(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

export function orderListing(orders, { search, status, sort }, requestedPage) {
  const query = search.trim().toLocaleLowerCase("vi");
  const orderCode = query.replace(/^#?dh\s*/, "").replace(/^#/, "");
  const phone = /^[+\d .()-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  const matches = orders.filter((order) =>
    (!status || order.status === status) &&
    (!query || order.full_name?.toLocaleLowerCase("vi").includes(query) ||
      (/^\d+$/.test(orderCode) && String(order.order_id).includes(orderCode)) ||
      (phone && String(order.phone ?? "").replace(/\D/g, "").includes(phone)))
  );
  if (sort === "oldest") {
    matches.sort((a, b) => (orderTimestamp(a.order_date) ?? Infinity) - (orderTimestamp(b.order_date) ?? Infinity));
  }

  const total = matches.length;
  const pages = Math.ceil(total / 20);
  const page = Math.max(1, Math.min(requestedPage, pages));
  const from = (page - 1) * 20;
  return { items: matches.slice(from, from + 20), total, page, pages, from: total ? from + 1 : 0, to: Math.min(from + 20, total) };
}
