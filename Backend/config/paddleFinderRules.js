const ALGORITHM_VERSION = "finder-spec-v1.0";
const RULE_VERSION = "geometry-v1.0";

const ENUMS = Object.freeze({
  skill_level: ["BEGINNER", "INTERMEDIATE", "ADVANCED", "UNSURE"],
  play_style: ["POWER", "CONTROL", "BALANCED", "UNSURE"],
  sport_background: ["TENNIS", "BADMINTON", "TABLE_TENNIS", "NONE", "OTHER"],
  primary_priority: ["FORGIVENESS", "MANEUVERABILITY", "REACH", "TWO_HANDED", "BALANCED", "UNSURE"],
  weight_preference: ["LIGHTER", "MEDIUM", "HEAVIER", "NO_PREFERENCE"],
});

const WEIGHT_PROFILES = Object.freeze({
  BASE: { weight_fit: 25, face_fit: 25, length_fit: 25, handle_fit: 25 },
  FORGIVENESS: { weight_fit: 20, face_fit: 40, length_fit: 15, handle_fit: 25 },
  MANEUVERABILITY: { weight_fit: 40, face_fit: 10, length_fit: 20, handle_fit: 30 },
  REACH: { weight_fit: 15, face_fit: 15, length_fit: 40, handle_fit: 30 },
  TWO_HANDED: { weight_fit: 15, face_fit: 15, length_fit: 25, handle_fit: 45 },
});

const CONFIG = Object.freeze({
  algorithmVersion: ALGORITHM_VERSION,
  ruleVersion: RULE_VERSION,
  scoringCoverageThreshold: 0.65,
  topK: { default: 3, min: 1, max: 5 },
  budget: { min: 1, max: 100_000_000 },
  bands: {
    weight: { lightMax: 225, mediumMax: 235 },
    width: { standardMin: 188, wideMin: 200 },
    length: { compactMax: 410, longMin: 415 },
    handle: { shortMax: 135, longMin: 140 },
  },
  bandScores: { exact: 100, adjacent: 70, opposite: 40 },
  weightProfiles: WEIGHT_PROFILES,
  enums: ENUMS,
  ranking: ["score_desc", "coverage_desc", "evidence_desc", "price_asc", "product_id_asc"],
});

const RULES = Object.freeze({
  weight: { LIGHT: "S-WGT-LIGHT-01", MEDIUM: "S-WGT-MED-01", HEAVY: "S-WGT-HEAVY-01" },
  face: { priority: "S-FACE-FORGIVE-01", control: "S-FACE-CONTROL-01", beginner: "S-FACE-FORGIVE-01" },
  length: { reach: "S-LEN-REACH-01", power: "S-LEN-REACH-01", compact: "S-LEN-MANEUVER-01" },
  handle: { tennis: "S-HND-TENNIS-01", twoHanded: "S-HND-TENNIS-01", quick: "S-HND-QUICK-01" },
});

module.exports = { CONFIG, ENUMS, RULES, ALGORITHM_VERSION, RULE_VERSION };
