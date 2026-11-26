import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_API_BASE_URL,
  assetUrl,
  joinApiUrl,
  normalizeApiBaseUrl,
} from "../src/config/api.js";

test("API config keeps the local port 5000 default", () => {
  assert.equal(normalizeApiBaseUrl(), DEFAULT_API_BASE_URL);
  assert.equal(joinApiUrl(undefined, "/api/products"), "http://localhost:5000/api/products");
});

test("API config supports a custom port and avoids duplicate slash or api segment", () => {
  assert.equal(normalizeApiBaseUrl("http://127.0.0.1:5100/api/"), "http://127.0.0.1:5100");
  assert.equal(joinApiUrl("http://127.0.0.1:5100/", "/api/orders"), "http://127.0.0.1:5100/api/orders");
});

test("asset URL preserves absolute/data/blob URLs and joins backend paths", () => {
  assert.equal(assetUrl("https://cdn.example.test/image.webp"), "https://cdn.example.test/image.webp");
  assert.equal(assetUrl("data:image/png;base64,abc"), "data:image/png;base64,abc");
  assert.equal(assetUrl("/uploads/products/demo.webp"), "http://localhost:5000/uploads/products/demo.webp");
  assert.equal(assetUrl(null, "/images/no-image.png"), "/images/no-image.png");
});
