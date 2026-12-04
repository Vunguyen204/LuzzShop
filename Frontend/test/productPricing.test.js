import test from "node:test";
import assert from "node:assert/strict";
import { productPricing } from "../src/config/productPricing.js";

test("promotion calculates savings and rounds the percentage from API prices", () => {
  assert.deepEqual(productPricing({ price: "3590000.00", old_price: "4308000.00" }), {
    price: 3590000, oldPrice: 4308000, isSale: true, discount: 17, savings: 718000,
  });
  assert.equal(productPricing({ price: "93.10", old_price: "100.13" }).savings, 7.03);
});

test("regular and invalid prices never get a discount", () => {
  for (const product of [
    { price: 100, old_price: null }, { price: 100, old_price: 100 }, { price: 100, old_price: 90 },
    { price: null, old_price: 100 }, { price: -1, old_price: 100 }, { price: 10, old_price: Infinity },
  ]) {
    const { isSale, discount, savings } = productPricing(product);
    assert.deepEqual({ isSale, discount, savings }, { isSale: false, discount: 0, savings: 0 });
  }
});
