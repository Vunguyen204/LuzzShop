export const PAGE_SIZE = 20;
export const emptyFilters = { search: "", category: "", brand: "", status: "", sort: "" };

const sorts = {
  price_asc: (a, b) => Number(a.price) - Number(b.price),
  price_desc: (a, b) => Number(b.price) - Number(a.price),
  stock_asc: (a, b) => Number(a.total_stock) - Number(b.total_stock),
  stock_desc: (a, b) => Number(b.total_stock) - Number(a.total_stock),
};

export function productListing(products, filters, requestedPage) {
  const query = filters.search.trim().toLocaleLowerCase("vi");
  const matches = products.filter((product) =>
    (!query || [product.product_name, product.sku].some((value) => value?.toLocaleLowerCase("vi").includes(query))) &&
    (!filters.category || Number(product.category_id) === Number(filters.category)) &&
    (!filters.brand || Number(product.brand_id) === Number(filters.brand)) &&
    (!filters.status || Number(product.status) === Number(filters.status))
  );
  const sort = sorts[filters.sort];
  if (sort) matches.sort(sort);

  const total = matches.length;
  const pages = Math.ceil(total / PAGE_SIZE);
  const page = Math.max(1, Math.min(requestedPage, pages));
  const offset = (page - 1) * PAGE_SIZE;
  return {
    items: matches.slice(offset, offset + PAGE_SIZE),
    page, pages, total,
    from: total ? offset + 1 : 0,
    to: Math.min(offset + PAGE_SIZE, total),
  };
}
