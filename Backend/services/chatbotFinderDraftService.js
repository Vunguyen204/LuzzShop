const { normalize } = require("./paddleAdvisorIntentRouter");

const REQUIRED = ["skill_level", "play_style", "sport_background", "primary_priority", "weight_preference", "budget_vnd"];
const LABELS = Object.freeze({ skill_level: "trình độ", play_style: "lối chơi", sport_background: "nền tảng thể thao", primary_priority: "ưu tiên chính", weight_preference: "mức trọng lượng mong muốn", budget_vnd: "ngân sách" });
const first = (value, entries) => entries.find(([pattern]) => pattern.test(value))?.[1];
const parseBudget = (value) => {
  const match = value.replace(/,/g, ".").match(/(\d+(?:\.\d+)?)\s*(trieu|tr|k|nghin|ngan|vnd|d)/);
  if (!match) return null; const multiplier = /trieu|tr/.test(match[2]) ? 1_000_000 : /k|nghin|ngan/.test(match[2]) ? 1_000 : 1;
  const result = Math.round(Number(match[1]) * multiplier); return result >= 1 && result <= 100_000_000 ? result : null;
};
const extractFinderAnswers = (message) => {
  const value = normalize(message), output = {};
  const skill = first(value, [[/nguoi moi|moi choi|beginner/,"BEGINNER"],[/trung cap|intermediate/,"INTERMEDIATE"],[/nang cao|advanced|chuyen nghiep/,"ADVANCED"],[/khong ro trinh do/,"UNSURE"]]); if (skill) output.skill_level = skill;
  const styleNegated = /khong (?:thien|can|muon|uu tien)(?: ve)? (?:suc manh|kiem soat|thien cong)/.test(value);
  const style = styleNegated ? null : first(value, [[/suc manh|thien cong|power/,"POWER"],[/kiem soat|control/,"CONTROL"],[/can bang|balanced/,"BALANCED"],[/khong ro loi choi/,"UNSURE"]]); if (style) output.play_style = style;
  const sport = first(value, [[/tennis/,"TENNIS"],[/cau long|badminton/,"BADMINTON"],[/bong ban|table tennis/,"TABLE_TENNIS"],[/chua choi|khong co nen tang|khong mon nao/,"NONE"],[/mon khac/,"OTHER"]]); if (sport) output.sport_background = sport;
  const priority = first(value, [[/de danh|forgiveness/,"FORGIVENESS"],[/linh hoat|maneuver/,"MANEUVERABILITY"],[/tam voi|reach/,"REACH"],[/hai tay|2 tay/,"TWO_HANDED"],[/uu tien can bang/,"BALANCED"],[/chua ro uu tien/,"UNSURE"]]); if (priority) output.primary_priority = priority;
  const weightNegated = /khong (?:can|thich|muon|uu tien)(?: mot)? vot (?:nhe|nang)/.test(value);
  const weight = weightNegated ? "NO_PREFERENCE" : first(value, [[/nhe hon|vot nhe|lighter/,"LIGHTER"],[/trung binh|medium/,"MEDIUM"],[/nang hon|vot nang|heavier/,"HEAVIER"],[/khong quan trong trong luong|khong uu tien trong luong/,"NO_PREFERENCE"]]); if (weight) output.weight_preference = weight;
  const budget = parseBudget(value); if (budget) output.budget_vnd = budget;
  return output;
};
const missingFinderFields = (answers) => REQUIRED.filter((field) => answers[field] === undefined);

module.exports = { LABELS, REQUIRED, extractFinderAnswers, missingFinderFields };
