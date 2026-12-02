import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogRequest, updateCatalogLocation, pageLinks, toggleCatalogFilter } from "../src/pages/productPage/catalogLocation.js";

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

test("rapid filter updates compose from the latest URL", () => {
  const start = new URLSearchParams("brand=Joola&page=2");
  const added = updateCatalogLocation(start, toggleCatalogFilter(start, "brand", "asics"));
  assert.equal(added.get("brand"), "joola,asics");
  assert.equal(added.has("page"), false);
  const removed = updateCatalogLocation(added, toggleCatalogFilter(added, "brand", "joola"));
  assert.equal(removed.get("brand"), "asics");
});
