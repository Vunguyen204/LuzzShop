import test from "node:test";
import assert from "node:assert/strict";
import { apiUrl } from "../src/config/api.js";
import { productImageSources } from "../src/pages/productDetailPage/productImages.js";

test("gallery keeps the selected variant first and uses the product cover second", () => {
  assert.deepEqual(productImageSources("/uploads/variant.webp", "/uploads/cover.webp"), [
    apiUrl("/uploads/variant.webp"), apiUrl("/uploads/cover.webp"),
  ]);
});

test("gallery collapses duplicate URLs and leaves missing images to the shared fallback", () => {
  const cover = apiUrl("/uploads/cover.webp");
  assert.deepEqual(productImageSources("  /uploads/cover.webp ", cover), [cover]);
  assert.deepEqual(productImageSources(null, "/uploads/cover.webp"), [cover]);
  assert.deepEqual(productImageSources("", undefined), []);
});
