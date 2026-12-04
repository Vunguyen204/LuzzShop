import assert from "node:assert/strict";
import test from "node:test";
import { paddleSpecListing } from "../src/pages/adminPaddleSpecsPage/listing.js";

test("searches names and SKUs, combines status and brand before paging", () => {
  const items = Array.from({ length: 43 }, (_, index) => ({
    product_name: "Vợt Forest", sku: `SKU-${index}`, brand_slug: index === 0 ? "other" : "forest",
    verification_status: index === 1 ? null : "DRAFT",
  }));
  const last = paddleSpecListing(items, { search: "VỢT FOREST", status: "DRAFT", brand: "forest", page: 9 });
  assert.deepEqual([last.total, last.from, last.to, last.page], [41, 41, 41, 3]);
  assert.equal(last.items[0].sku, "SKU-42");
  assert.equal(paddleSpecListing(items, { search: "sku-1", status: "NONE", brand: "forest", page: 1 }).items[0].sku, "SKU-1");
  assert.equal(paddleSpecListing(items, { search: "sku-0", status: "NONE", brand: "forest" }).total, 0);
});
