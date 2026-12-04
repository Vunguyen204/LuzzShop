const DAY = 86_400_000;
const vietnamDate = (date) => new Date(date + 7 * 3_600_000).toISOString().slice(0, 10);

export function quickFilters(days, now = Date.now()) {
  return { from: vietnamDate(now - (days - 1) * DAY), to: vietnamDate(now), source: "ALL" };
}

export function validateFilters({ from, to }) {
  if (!from || !to) return "Vui lòng chọn cả ngày bắt đầu và ngày kết thúc.";
  if (from > to) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
  if (Date.parse(to) - Date.parse(from) >= 366 * DAY) return "Khoảng thời gian tối đa là 366 ngày.";
  return "";
}

export function productPage(products, search, sort, page) {
  const query = search.trim().toLocaleLowerCase("vi-VN");
  const matches = products.filter((item) =>
    (item.product_name || `Sản phẩm #${item.product_id}`).toLocaleLowerCase("vi-VN").includes(query));
  if (sort !== "default") matches.sort((a, b) => b[sort] - a[sort]);
  const pages = Math.max(1, Math.ceil(matches.length / 10));
  const current = Math.min(Math.max(page, 1), pages);
  return { items: matches.slice((current - 1) * 10, current * 10), total: matches.length, pages, current };
}

export function trendAxis(days) {
  const peak = Math.max(1, ...days.flatMap(({ started, completed, empty }) => [started, completed, empty]));
  const step = Math.ceil(peak / 4);
  const top = (peak <= 4 ? peak : 4 * step);
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, index) => top - index * step) };
}
