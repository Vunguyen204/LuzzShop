import assert from "node:assert/strict";
import test from "node:test";
import { categoryRows, matchesTaxonomy } from "../src/components/adminTaxonomy/listing.js";

test("places children below their actual parents and keeps child matches when a parent is filtered out", () => {
  const root = { category_id: 1, category_name: "Vợt", status: 1 };
  const child = { category_id: 2, parent_id: "1", category_name: "Mặt rộng", slug: "mat-rong", status: 0 };
  const other = { category_id: 3, category_name: "Giày", status: 1 };
  const ordered = categoryRows([root, other, child]);
  assert.deepEqual(ordered.map(({ row, depth }) => [row.category_id, depth]), [[1, 0], [2, 1], [3, 0]]);
  assert.deepEqual(ordered.filter(({ row }) => matchesTaxonomy(row, "category_name", "MAT-RONG", "0")).map(({ row }) => row), [child]);
});

test("shows cyclic and orphaned rows once and filters brands without changing slug values", () => {
  assert.equal(categoryRows([{ category_id: 1, parent_id: 2 }, { category_id: 2, parent_id: 1 }, { category_id: 3, parent_id: 8 }]).length, 3);
  const brand = { brand_name: "Wika", slug: "Wikia", status: "1" };
  assert.equal(matchesTaxonomy(brand, "brand_name", "wikia", "1"), true);
  assert.equal(matchesTaxonomy(brand, "brand_name", "Wika", "0"), false);
  assert.equal(brand.slug, "Wikia");
});
