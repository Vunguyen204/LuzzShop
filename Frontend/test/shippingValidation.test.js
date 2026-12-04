import test from "node:test";
import assert from "node:assert/strict";
import { shippingErrors } from "../src/pages/checkOutPage/shippingValidation.js";

test("checkout identifies required fields and accepts an empty note", () => {
  assert.deepEqual(Object.keys(shippingErrors({ full_name: " ", phone: "", address: "", note: "" })), [
    "full_name", "phone", "address",
  ]);
  assert.deepEqual(shippingErrors({ full_name: "Khách Mô Phỏng", phone: "+84 900 000 000",
    address: "Địa chỉ kiểm thử 123", note: "" }), {});
});

test("checkout mirrors backend field boundaries", () => {
  assert.deepEqual(Object.keys(shippingErrors({ full_name: "a".repeat(101), phone: "abc",
    address: "a".repeat(1001), note: "a".repeat(2001) })), ["full_name", "phone", "address", "note"]);
});
