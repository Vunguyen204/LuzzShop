import http from "./http";
import { apiUrl } from "../config/api";

const endpoint = apiUrl("/api/admin/product-imports");

export async function downloadProductImportTemplate() {
  const { data } = await http.get(`${endpoint}/template`, { responseType: "blob", timeout: 20_000 });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = "luzzshop-bulk-import-template.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function previewProductImport(workbook, images) {
  const form = new FormData();
  form.append("workbook", workbook);
  images.forEach((image) => form.append("images[]", image));
  const { data } = await http.post(`${endpoint}/previews`, form, { timeout: 180_000 });
  return data;
}

export async function confirmProductImport(preview, key) {
  const { data } = await http.post(`${endpoint}/previews/${preview.preview_id}/confirm`,
    { digest: preview.digest, mode: "CREATE_ONLY" },
    { headers: { "Idempotency-Key": key }, timeout: 60_000 },
  );
  return data;
}
