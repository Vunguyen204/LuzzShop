const axes = ["power", "control", "spin", "sweet_spot", "hand_speed"];
const sourcePattern = /^https:\/\/www\.thichpickleball\.com\/vot\/[a-z0-9-]+\/$/;

function serializeReferenceRadar(row) {
  if (!sourcePattern.test(row.source_url) || !row.assessment_version || !row.source_model ||
      !row.collected_on || !row.limitations || !["EXACT_MATCH", "EQUIVALENT"].includes(row.identity_status) ||
      (row.identity_status === "EQUIVALENT" && !row.equivalence_evidence_url?.startsWith("https://"))) return null;

  const scores = Object.fromEntries(axes.map(key => {
    const raw = row[key];
    const value = typeof raw === "number" || (typeof raw === "string" && /^\d+(\.\d+)?$/.test(raw)) ? Number(raw) : NaN;
    return [key, value];
  }));
  if (Object.values(scores).some(value => !Number.isFinite(value) || value < 0 || value > 10)) return null;

  return {
    version: "v2.0",
    publisher: "Thích Pickleball",
    assessment_version: row.assessment_version,
    source_url: row.source_url,
    source_model: row.source_model,
    collected_on: row.collected_on,
    identity_status: row.identity_status,
    equivalence_evidence_url: row.equivalence_evidence_url,
    limitations: row.limitations,
    scores,
  };
}

async function loadReferenceRadars(executor, productIds) {
  if (!productIds.length) return new Map();
  try {
    const [rows] = await executor.query(
      "SELECT r.*, DATE_FORMAT(r.collected_on, '%Y-%m-%d') AS collected_on FROM paddle_reference_radar r WHERE product_id IN (?)",
      [productIds],
    );
    return new Map(rows.map(row => [Number(row.product_id), serializeReferenceRadar(row)]));
  } catch (error) {
    // Schema 017 stays operational until Radar activation.
    if (error.code === "ER_NO_SUCH_TABLE") return new Map();
    throw error;
  }
}

module.exports = { loadReferenceRadars, serializeReferenceRadar };
