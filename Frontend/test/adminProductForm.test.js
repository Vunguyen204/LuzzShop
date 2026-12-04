import assert from "node:assert/strict";
import test from "node:test";
import { displayPrice, priceError } from "../src/pages/adminProductPage/productFormValues.js";

test("formats VND for display without coercing stored decimal strings", () => {
  assert.equal(displayPrice("460000.00"), "460.000");
  assert.equal(displayPrice("9007199254740993.01"), "9.007.199.254.740.993,01");
  assert.equal(displayPrice(""), "");
});

test("retains whole-dong validation for new amounts and allows unchanged fractional data", () => {
  assert.equal(priceError("460000.25", "460000.25", true), "");
  assert.equal(priceError("460000.00", "", true), "");
  assert.equal(priceError("", "", false), "");
  assert.ok(priceError("", "", true));
  assert.ok(priceError("460000.25", "", true));
  assert.ok(priceError("460.000", "", true));
});
