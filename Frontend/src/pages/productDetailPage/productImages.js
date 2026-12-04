import { assetUrl } from "../../config/api.js";

export function productImageSources(variantImage, productImage) {
  const sources = [variantImage, productImage]
    .filter((value) => typeof value === "string" && value.trim())
    .map((value) => assetUrl(value.trim()));
  return [...new Set(sources)];
}
