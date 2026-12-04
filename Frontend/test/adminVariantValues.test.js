import assert from "node:assert/strict";
import test from "node:test";
import { sizeLabel, variantImage } from "../src/pages/adminVariantPage/variantValues.js";

test("displays absent sizes and the legacy accessory marker without changing literal sizes", () => {
  assert.equal(sizeLabel("<>"), "Không áp dụng");
  assert.equal(sizeLabel(null), "Không áp dụng");
  assert.equal(sizeLabel("40"), "40");
});

test("uses only the given variant image and leaves missing images for the shared fallback", () => {
  assert.equal(variantImage(null, "luzz"), null);
  assert.equal(variantImage("forest.png", "luzz"), "/uploads/products/luzz/forest.png");
  assert.equal(variantImage("/uploads/products/previous/forest.png", "luzz"), "/uploads/products/previous/forest.png");
});
