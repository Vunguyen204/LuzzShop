import assert from "node:assert/strict";
import test from "node:test";
import { cartQuantityIssue, cartSummary, decodeCart } from "../src/pages/cartPage/cartData.js";

const sale = { product_id: 1, variant_id: 11, price: "79000", old_price: "100000", quantity: 2, stock: 3 };
const regular = { product_id: 2, variant_id: 22, price: 35000, quantity: 1, stock: 4 };

test("summary counts units and shows savings without applying the discount twice", () => {
  assert.deepEqual(cartSummary([sale, regular]), { count: 3, total: 193000, savings: 42000, valid: true });
  assert.equal(cartSummary([{ ...sale, old_price: 0 }]).savings, 0);
});

test("quantity updates require stock and integers from one through the available count", () => {
  assert.equal(cartQuantityIssue(sale, "3"), null);
  assert.equal(cartQuantityIssue(sale, 4), "limit");
  assert.equal(cartQuantityIssue(sale, 1.5), "quantity");
  assert.equal(cartQuantityIssue(sale, ""), "quantity");
  assert.equal(cartQuantityIssue({ ...sale, stock: 0 }, 1), "stock");
});

test("invalid checkout lines fail closed while older lines without a stock snapshot remain usable", () => {
  for (const items of [[], [sale, sale], [{ ...sale, variant_id: null }], [{ ...sale, quantity: 4 }], [{ ...sale, price: null }]]) {
    assert.equal(cartSummary(items).valid, false);
  }
  assert.equal(cartSummary([{ ...sale, price: null }]).total, null);
  assert.equal(cartSummary([{ ...sale, stock: undefined }]).valid, true);
});

test("missing local storage is empty while malformed data is reported as an error", () => {
  assert.deepEqual(decodeCart(null), []);
  assert.deepEqual(decodeCart(JSON.stringify([sale])), [sale]);
  for (const raw of ["{", "{}", "[null]"]) assert.throws(() => decodeCart(raw));
});
