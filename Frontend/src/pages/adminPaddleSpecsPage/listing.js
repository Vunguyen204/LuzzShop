export function paddleSpecListing(items, { search, status, brand, page }) {
  const query = search.trim().toLocaleLowerCase("vi");
  const matches = items.filter((item) =>
    [item.product_name, item.sku].some((value) => String(value ?? "").toLocaleLowerCase("vi").includes(query)) &&
    (!status || (item.verification_status || "NONE") === status) &&
    (!brand || item.brand_slug === brand)
  );
  const total = matches.length;
  const pages = Math.ceil(total / 20);
  const current = Math.max(1, Math.min(Number.parseInt(page, 10) || 1, pages));
  const offset = (current - 1) * 20;
  return { items: matches.slice(offset, offset + 20), page: current, pages, total, from: total ? offset + 1 : 0, to: Math.min(offset + 20, total) };
}
