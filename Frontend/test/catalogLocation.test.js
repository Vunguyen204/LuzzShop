import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogItemRange, catalogRequest, clearCatalogFilters, parsePriceRange, updateCatalogLocation, pageLinks, toggleCatalogFilter } from "../src/pages/productPage/catalogLocation.js";

test("catalog URL round trips multi-select, search, sort and page", () => {
  const url = new URLSearchParams("search=Joola&brand=joola,kamito&page=3&sort=price_asc");
  assert.deepEqual(Object.fromEntries(catalogRequest(url)), Object.fromEntries(url));
  assert.equal(updateCatalogLocation(url, { page: "4" }).get("page"), "4");
  const next = updateCatalogLocation(url, { category: ["ao", "quan"] });
  assert.equal(next.get("category"), "ao,quan");
  assert.equal(next.has("page"), false);
  assert.equal(next.get("search"), "Joola");
  assert.equal(updateCatalogLocation(url, { sort: "newest" }).has("page"), false);
  assert.equal(updateCatalogLocation(url, { search: "Asics" }).has("page"), false);
});

test("category and sale scopes come from the route", () => {
  const url = new URLSearchParams("category=ao,quan&sale_only=false&discount_band=under20&limit=48");
  const category = catalogRequest(url, { slug: "vot-pickleball" });
  assert.deepEqual(Object.fromEntries(category), { category: "vot-pickleball" });
  const sale = catalogRequest(url, { saleOnly: true });
  assert.deepEqual(Object.fromEntries(sale), {
    category: "ao,quan", discount_band: "under20", sale_only: "true",
  });
});

test("pagination exposes the current, adjacent and boundary pages", () => {
  assert.deepEqual(pageLinks(1, 12), [1, 2, "gap-12", 12]);
  assert.deepEqual(pageLinks(6, 12), [1, "gap-5", 5, 6, 7, "gap-12", 12]);
  assert.deepEqual(pageLinks(12, 12), [1, "gap-11", 11, 12]);
  assert.deepEqual(pageLinks(1, 1), [1]);
});

test("result range uses API page size and the items actually returned", () => {
  const data = { limit: 12, total_items: 134 };
  assert.deepEqual(catalogItemRange({ ...data, page: 1, items: Array(12) }), { start: 1, end: 12, total: 134 });
  assert.deepEqual(catalogItemRange({ ...data, page: 6, items: Array(12) }), { start: 61, end: 72, total: 134 });
  assert.deepEqual(catalogItemRange({ ...data, page: 12, items: Array(2) }), { start: 133, end: 134, total: 134 });
  assert.equal(catalogItemRange({ ...data, page: 13, items: [] }), null);
  assert.deepEqual(catalogItemRange({ page: 1, limit: 8, total_items: 3, items: Array(3) }), { start: 1, end: 3, total: 3 });
});

test("rapid filter updates compose from the latest URL", () => {
  const start = new URLSearchParams("brand=Joola&page=2");
  const added = updateCatalogLocation(start, toggleCatalogFilter(start, "brand", "asics"));
  assert.equal(added.get("brand"), "joola,asics");
  assert.equal(added.has("page"), false);
  const removed = updateCatalogLocation(added, toggleCatalogFilter(added, "brand", "joola"));
  assert.equal(removed.get("brand"), "asics");
});

test("custom price bounds round trip and clearing filters keeps search and sort", () => {
  const start = new URLSearchParams("search=Joola&sort=price_desc&page=2&category=ao&brand=joola&price_band=above3m");
  const prices = parsePriceRange("1000000", "3000000.50");
  assert.deepEqual(prices, { min_price: "1000000", max_price: "3000000.50" });
  const next = updateCatalogLocation(start, prices);
  assert.equal(next.has("page"), false);
  assert.deepEqual(Object.fromEntries(catalogRequest(next)), Object.fromEntries(next));
  assert.deepEqual(Object.fromEntries(updateCatalogLocation(next, clearCatalogFilters)), {
    search: "Joola", sort: "price_desc",
  });
});

test("price form accepts open bounds and validates the API format", () => {
  assert.deepEqual(parsePriceRange("", "0"), { min_price: null, max_price: "0" });
  assert.deepEqual(parsePriceRange("0", ""), { min_price: "0", max_price: null });
  for (const [min, max] of [["-5", ""], ["200", "100"], ["", "10000000000"], ["1.001", ""], ["1e6", ""], ["1,000", ""]]) {
    assert.equal(parsePriceRange(min, max), null);
  }
});
