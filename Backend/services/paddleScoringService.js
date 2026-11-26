const { CONFIG, RULES } = require("../config/paddleFinderRules");

const finite = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
const round = (value, digits = 2) => Number(Number(value).toFixed(digits));
const clamp = (value) => Math.max(0, Math.min(100, value));

const bandOf = {
  weight(value) { return value <= CONFIG.bands.weight.lightMax ? "LIGHT" : value <= CONFIG.bands.weight.mediumMax ? "MEDIUM" : "HEAVY"; },
  face(value) { return value >= CONFIG.bands.width.wideMin ? "WIDE" : value >= CONFIG.bands.width.standardMin ? "STANDARD" : "NARROW"; },
  length(value) { return value <= CONFIG.bands.length.compactMax ? "COMPACT" : value >= CONFIG.bands.length.longMin ? "LONG" : "STANDARD"; },
  handle(value) { return value <= CONFIG.bands.handle.shortMax ? "SHORT" : value >= CONFIG.bands.handle.longMin ? "LONG" : "STANDARD"; },
};

const bandOrder = {
  weight: ["LIGHT", "MEDIUM", "HEAVY"], face: ["NARROW", "STANDARD", "WIDE"],
  length: ["COMPACT", "STANDARD", "LONG"], handle: ["SHORT", "STANDARD", "LONG"],
};

const bandSuitability = (kind, actual, desired) => {
  const distance = Math.abs(bandOrder[kind].indexOf(actual) - bandOrder[kind].indexOf(desired));
  return distance === 0 ? CONFIG.bandScores.exact : distance === 1 ? CONFIG.bandScores.adjacent : CONFIG.bandScores.opposite;
};

const representativeWeight = (spec) => {
  if (finite(spec?.average_weight_g)) return { value: Number(spec.average_weight_g), semantics: "AVERAGE", fields: ["average_weight_g"] };
  if (finite(spec?.static_weight_min_g) && finite(spec?.static_weight_max_g)) {
    return { value: (Number(spec.static_weight_min_g) + Number(spec.static_weight_max_g)) / 2, semantics: "RANGE_MIDPOINT", fields: ["static_weight_min_g", "static_weight_max_g"] };
  }
  return { value: null, semantics: "UNKNOWN", fields: ["average_weight_g", "static_weight_min_g", "static_weight_max_g"] };
};

const normalizeFacts = (spec) => ({
  weight_fit: { ...representativeWeight(spec), unit: "g", kind: "weight" },
  face_fit: { value: finite(spec?.paddle_width_mm) ? Number(spec.paddle_width_mm) : null, fields: ["paddle_width_mm"], unit: "mm", kind: "face" },
  length_fit: { value: finite(spec?.paddle_length_mm) ? Number(spec.paddle_length_mm) : null, fields: ["paddle_length_mm"], unit: "mm", kind: "length" },
  handle_fit: { value: finite(spec?.handle_length_mm) ? Number(spec.handle_length_mm) : null, fields: ["handle_length_mm"], unit: "mm", kind: "handle" },
});

const resolvePreferences = (answers) => {
  const profile = CONFIG.weightProfiles[answers.primary_priority] || CONFIG.weightProfiles.BASE;
  const preferences = {};
  const suppressed = [];
  const set = (criterion, desired, ruleId, precedence) => {
    if (!preferences[criterion] || precedence < preferences[criterion].precedence) {
      if (preferences[criterion]) suppressed.push(preferences[criterion].rule_id);
      preferences[criterion] = { desired, rule_id: ruleId, precedence };
    } else suppressed.push(ruleId);
  };

  if (answers.primary_priority === "FORGIVENESS") set("face_fit", "WIDE", RULES.face.priority, 1);
  if (answers.primary_priority === "MANEUVERABILITY") {
    set("length_fit", "COMPACT", RULES.length.compact, 1); set("handle_fit", "SHORT", RULES.handle.quick, 1);
  }
  if (answers.primary_priority === "REACH") {
    set("length_fit", "LONG", RULES.length.reach, 1); set("handle_fit", "LONG", RULES.handle.tennis, 1);
  }
  if (answers.primary_priority === "TWO_HANDED") set("handle_fit", "LONG", RULES.handle.twoHanded, 1);

  const weightMap = { LIGHTER: "LIGHT", MEDIUM: "MEDIUM", HEAVIER: "HEAVY" };
  if (weightMap[answers.weight_preference]) set("weight_fit", weightMap[answers.weight_preference], RULES.weight[weightMap[answers.weight_preference]], 0);

  if (answers.play_style === "POWER") set("length_fit", "LONG", RULES.length.power, 2);
  if (answers.play_style === "CONTROL") set("face_fit", "WIDE", RULES.face.control, 2);
  if (answers.sport_background === "TENNIS") {
    set("length_fit", "LONG", RULES.length.reach, 3); set("handle_fit", "LONG", RULES.handle.tennis, 3);
  }
  if (["BADMINTON", "TABLE_TENNIS"].includes(answers.sport_background)) {
    set("length_fit", "COMPACT", RULES.length.compact, 3); set("handle_fit", "SHORT", RULES.handle.quick, 3);
  }
  if (answers.skill_level === "BEGINNER") {
    set("face_fit", "WIDE", RULES.face.beginner, 4); set("length_fit", "COMPACT", RULES.length.compact, 4);
  }
  return { preferences, weights: profile, suppressed_rule_ids: [...new Set(suppressed)] };
};

const verifiedFieldSupport = (sources, fields) => fields.every((field) => sources.some((source) =>
  source.verification_status === "VERIFIED" && Array.isArray(source.supported_fields) && source.supported_fields.includes(field)));

const scoreCandidate = (candidate, answers) => {
  const facts = normalizeFacts(candidate.spec);
  const resolved = resolvePreferences(answers);
  const applied = Object.entries(resolved.preferences);
  if (!applied.length) return { score: null, score_raw: null, scoring_coverage: 0, confidence: "INSUFFICIENT", breakdown: [], no_preferences: true, suppressed_rule_ids: resolved.suppressed_rule_ids };

  let applicableWeight = 0; let evaluableWeight = 0; let weighted = 0;
  const breakdown = [];
  for (const [criterion, preference] of applied) {
    const weight = resolved.weights[criterion];
    const fact = facts[criterion];
    applicableWeight += weight;
    const supported = fact.value !== null && verifiedFieldSupport(candidate.sources || [], fact.fields);
    if (!supported) {
      breakdown.push({ criterion, weight, evaluable: false, score: null, desired_band: preference.desired, rule_ids: [preference.rule_id], facts: fact.fields.map((field) => ({ field, value: candidate.spec?.[field] ?? null })) });
      continue;
    }
    const actualBand = bandOf[fact.kind](fact.value);
    const suitability = bandSuitability(fact.kind, actualBand, preference.desired);
    evaluableWeight += weight; weighted += weight * suitability;
    breakdown.push({ criterion, weight, evaluable: true, score: suitability, desired_band: preference.desired, actual_band: actualBand, rule_ids: [preference.rule_id], facts: [{ field: fact.fields.join("+"), value: round(fact.value), unit: fact.unit, semantics: fact.semantics }] });
  }
  const coverage = applicableWeight ? evaluableWeight / applicableWeight : 0;
  const rawKnown = evaluableWeight ? weighted / evaluableWeight : 0;
  // Unevaluable criteria contribute zero to the full applicable denominator.
  // This guarantees that removing an unfavourable known fact cannot improve a
  // candidate's score; coverage remains visible as a separate confidence axis.
  const scoreRaw = clamp(rawKnown * coverage);
  const evaluableCount = breakdown.filter((item) => item.evaluable).length;
  const confidence = coverage >= 0.85 && evaluableCount >= 3 ? "HIGH" : coverage >= 0.70 ? "MEDIUM" : coverage >= CONFIG.scoringCoverageThreshold ? "LIMITED" : "INSUFFICIENT";
  const score = round(scoreRaw);
  const label = score >= 80 ? "PHU_HOP_CAO" : score >= 65 ? "KHA_PHU_HOP" : score >= 50 ? "PHU_HOP_CO_DIEU_KIEN" : "CAN_NHAC_HAN_CHE";
  return {
    score, score_raw: round(scoreRaw, 4), label, scoring_coverage: round(coverage, 4), confidence,
    breakdown, no_preferences: false, passes_coverage: coverage >= CONFIG.scoringCoverageThreshold,
    suppressed_rule_ids: resolved.suppressed_rule_ids,
    warning: score < 50 ? "Mức độ phù hợp hạn chế; nên xem kỹ đánh đổi và thử vợt thực tế." : null,
  };
};

const compareRanked = (left, right) => (right.suitability.score_raw - left.suitability.score_raw)
  || (right.suitability.scoring_coverage - left.suitability.scoring_coverage)
  || (right.quality.technical_evidence_coverage - left.quality.technical_evidence_coverage)
  || (left.price - right.price)
  || (left.product_id - right.product_id);

module.exports = { bandOf, bandSuitability, representativeWeight, normalizeFacts, resolvePreferences, scoreCandidate, compareRanked, verifiedFieldSupport };
