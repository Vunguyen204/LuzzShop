import { SHAPE_LABELS, TECHNICAL_FIELDS } from "../../config/paddleSpecs.js";

const numberFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const present = (value) => value != null && String(value).trim() !== "";
const weightBounds = ["static_weight_min_g", "static_weight_max_g"];
const fields = new Map(TECHNICAL_FIELDS.map((field) => [field.key, field]));
const order = [
  "core_thickness_mm", "average_weight_g", ...weightBounds,
  "face_material", "core_material", "construction", "paddle_length_mm",
  "paddle_width_mm", "handle_length_mm", "grip_circumference_mm", "paddle_shape", "balance_point_mm",
];

export function technicalRows(spec = {}) {
  const [min, max] = weightBounds.map((field) => spec[field]);
  const hasRange = present(min) && present(max);
  return order.flatMap((key) => {
    const value = spec[key];
    if (!present(value)) return [];
    if (hasRange && key === "static_weight_max_g") return [];
    if (hasRange && key === "static_weight_min_g") {
      return [["Khoảng trọng lượng", `${numberFormat.format(min)}–${numberFormat.format(max)} g`]];
    }
    const { label, type, unit } = fields.get(key);
    const text = type === "number" ? `${numberFormat.format(value)} ${unit}`
      : type === "shape" ? SHAPE_LABELS[value] : value;
    return present(text) ? [[label, text]] : [];
  });
}
