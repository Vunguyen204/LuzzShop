import test from "node:test";
import assert from "node:assert/strict";
import { categoryArt, categoryDestination, categoryPath, categoryTree, megaCategoryIcon, menuActive, menuPath, searchPath } from "../src/components/header/navigation.js";

test("active menu resolves configured paths and highlights the catalog on category and detail routes", () => {
  assert.equal(menuPath("/news/?foo=bar#article"), "/news");
  assert.equal(menuActive("/", "/products"), false);
  assert.equal(menuActive("/products", "/category/demo"), true);
  assert.equal(menuActive("/products", "/products/slug"), true);
  assert.equal(menuActive("/saleoff", "/products"), false);
  assert.equal(menuActive("/contactus?source=header", "/contactus"), true);
});

test("category tree keeps API order, supports mixed ID types and groups child slugs in a single catalog filter", () => {
  const [parent, standalone] = categoryTree([
    { category_id: 22, parent_id: null, slug: "equipment" },
    { category_id: 44, parent_id: null, slug: "accessory" },
    { category_id: 33, parent_id: "22", slug: "shoes" },
  ]);
  assert.deepEqual(parent.children.map(({ slug }) => slug), ["shoes"]);
  assert.equal(categoryDestination(parent), "/products?category=equipment%2Cshoes");
  assert.equal(categoryDestination(standalone), "/category/accessory");
  assert.equal(categoryPath("giày"), "/category/gi%C3%A0y");
  assert.equal(categoryArt("Trang phục Pickleball").icon, "shirt");
});

test("search preserves URL encoding and starts a new catalog query", () => {
  assert.equal(searchPath("  "), null);
  assert.equal(searchPath("Vợt & giày"), "/products?search=V%E1%BB%A3t%20%26%20gi%C3%A0y");
});

test("Mega Menu selects outline icons by category slug and handles new categories", () => {
  assert.equal(megaCategoryIcon("vot-pickleball"), "paddle");
  assert.equal(megaCategoryIcon("giay-pickleball"), "shoe");
  assert.equal(megaCategoryIcon("trang-phuc-pickleball"), "shirt");
  assert.equal(megaCategoryIcon("phu-kien"), "bag");
  assert.equal(megaCategoryIcon("future-category"), "category");
});
