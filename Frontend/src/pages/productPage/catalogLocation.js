const filterKeys = ["category", "brand", "price_band", "discount_band"];

export function catalogRequest(location, { slug, saleOnly } = {}) {
  const request = new URLSearchParams();
  for (const key of ["search", ...filterKeys, "sort", "page"]) {
    if ((key === "category" && slug) || (key === "discount_band" && !saleOnly)) continue;
    const value = location.get(key)?.trim();
    if (value) request.set(key, value);
  }
  if (slug) request.set("category", slug);
  if (saleOnly) request.set("sale_only", "true");
  return request;
}

export function updateCatalogLocation(location, updates) {
  const next = new URLSearchParams(location);
  for (const [key, value] of Object.entries(updates)) {
    const serialized = Array.isArray(value) ? value.join(",") : value;
    if (serialized) next.set(key, serialized);
    else next.delete(key);
  }
  if (!Object.hasOwn(updates, "page")) next.delete("page");
  return next;
}

export function toggleCatalogFilter(location, key, value) {
  const values = [...new Set(location.get(key)?.toLowerCase().split(",").filter(Boolean))];
  if (values.includes(value)) return { [key]: values.filter((item) => item !== value) };
  if ((key === "category" || key === "brand") && values.length >= 20) return null;
  return { [key]: [...values, value] };
}

export function pageLinks(page, totalPages) {
  const pages = totalPages <= 7
    ? Array.from({ length: totalPages }, (_, index) => index + 1)
    : [...new Set([1, page - 1, page, page + 1, totalPages])]
      .filter((value) => value >= 1 && value <= totalPages);
  return pages.flatMap((value, index) =>
    index > 0 && value - pages[index - 1] > 1 ? [`gap-${value}`, value] : [value],
  );
}
