export const menuPath = (value) => (String(value || "/").split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/");

export function menuActive(destination, pathname) {
  const path = menuPath(destination);
  const current = menuPath(pathname);
  return path === current || (path === "/products" && (
    current.startsWith("/products/") || current.startsWith("/category/")
  ));
}

export function categoryTree(categories) {
  const children = new Map();
  for (const category of categories) {
    if (category.parent_id == null) continue;
    const parent = String(category.parent_id);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(category);
  }
  return categories.filter((category) => category.parent_id == null).map((category) => ({
    ...category,
    children: children.get(String(category.category_id)) ?? [],
  }));
}

export const categoryPath = (slug) => `/category/${encodeURIComponent(slug)}`;
export function categoryDestination({ slug, children = [] }) {
  if (!children.length) return categoryPath(slug);
  const category = [slug, ...children.map((child) => child.slug)].join(",");
  return `/products?${new URLSearchParams({ category })}`;
}

export const searchPath = (keyword) => keyword.trim() ? `/products?search=${encodeURIComponent(keyword)}` : null;

const megaCategoryIcons = new Map([
  ["vot-pickleball", "paddle"],
  ["giay-pickleball", "shoe"],
  ["trang-phuc-pickleball", "shirt"],
  ["phu-kien", "bag"],
]);

export const megaCategoryIcon = (slug) => megaCategoryIcons.get(slug) ?? "category";

export function categoryArt(name) {
  const key = name.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  if (/\bvot\b/.test(key)) return { icon: "paddle" };
  if (/\bgiay\b/.test(key)) return { icon: "shoe" };
  if (/trang phuc|\bao\b|\bquan\b/.test(key)) return { icon: "shirt" };
  return { icon: "bag" };
}
