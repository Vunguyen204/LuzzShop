import assert from "node:assert/strict";
import test from "node:test";
import { emptyFilters, productListing } from "../src/pages/adminProductPage/productListing.js";

const products = Array.from({ length: 43 }, (_, index) => {
  const id = index + 1;
  return {
    product_id: id, product_name: `Vợt mẫu ${id}`, sku: id === 43 ? null : `SKU-${id}`,
    category_id: id % 2, brand_id: id % 3, status: id % 5 ? 1 : 0, price: id * 100, total_stock: 44 - id,
  };
});

test("pages the complete list in groups of 20 and clamps to the last result", () => {
  const first = productListing(products, emptyFilters, 1);
  const second = productListing(products, emptyFilters, 2);
  const last = productListing(products, emptyFilters, 99);
  assert.deepEqual([first.from, first.to, second.from, second.to, last.from, last.to, last.page, last.pages], [1, 20, 21, 40, 41, 43, 3, 3]);
  assert.deepEqual([...first.items, ...second.items, ...last.items], products);
});

test("finds names and SKU case-insensitively across every page", () => {
  assert.equal(productListing(products, { ...emptyFilters, search: " sku-42 " }, 1).items[0].product_id, 42);
  assert.equal(productListing(products, { ...emptyFilters, search: "VỢT MẪU 43" }, 1).items[0].product_id, 43);
  assert.deepEqual(productListing(products, { ...emptyFilters, search: "không tồn tại" }, 3),
    { items: [], page: 1, pages: 0, total: 0, from: 0, to: 0 });
});

test("combines category, brand and disabled status before sorting without changing the source order", () => {
  const filters = { ...emptyFilters, category: "1", brand: "0", status: "0", sort: "price_desc" };
  assert.deepEqual(productListing(products, filters, 1).items.map(({ product_id }) => product_id), [15]);
  assert.equal(productListing(products, { ...emptyFilters, sort: "stock_asc" }, 1).items[0].product_id, 43);
  assert.equal(products[0].product_id, 1);
});
