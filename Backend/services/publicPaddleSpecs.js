const { TECHNICAL_FIELDS } = require("../config/paddleRubric");
const { evaluateRecommendation, evaluateTechnicalEvidence } = require("./paddleQualityService");

// The two inertia metrics have no unit in the current public data model.
const publicFields = [
  "static_weight_min_g", "static_weight_max_g", "average_weight_g", "core_thickness_mm",
  "paddle_length_mm", "paddle_width_mm", "handle_length_mm", "grip_circumference_mm",
  "balance_point_mm", "face_material", "core_material", "construction", "paddle_shape",
];

function supportedFields(raw) {
  try {
    const fields = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(fields) ? fields : [];
  } catch {
    return [];
  }
}

async function loadPublicPaddleSpecs(executor, product) {
  if (product.category_slug !== "vot-pickleball") return null;
  const [rows] = await executor.execute(`
    SELECT ps.verification_status, ${TECHNICAL_FIELDS.map((field) => `ps.${field}`).join(", ")},
           s.paddle_spec_source_id, s.verification_status AS source_status, s.supported_fields
    FROM paddle_specs ps
    JOIN products p ON p.product_id = ps.product_id AND p.status = 1
    JOIN categories c ON c.category_id = p.category_id AND c.slug = 'vot-pickleball'
    LEFT JOIN paddle_spec_sources s ON s.paddle_spec_id = ps.paddle_spec_id
      AND s.verification_status IN ('VERIFIED', 'PENDING')
    WHERE ps.product_id = ? AND ps.verification_status = 'VERIFIED'
  `, [product.product_id]);
  const spec = rows[0];
  if (!spec) return null;

  const sources = rows.filter((row) => row.paddle_spec_source_id != null).map((row) => ({
    paddle_spec_source_id: row.paddle_spec_source_id,
    verification_status: row.source_status,
    supported_fields: supportedFields(row.supported_fields),
  }));
  const evidence = evaluateTechnicalEvidence(spec, sources);
  if (!evaluateRecommendation(product, spec, evidence).technical_verified) return null;

  const values = publicFields.filter((field) => spec[field] != null && spec[field] !== "")
    .map((field) => [field, spec[field]]);
  return values.length ? Object.fromEntries(values) : null;
}

module.exports = { loadPublicPaddleSpecs };
