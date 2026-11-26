import test from "node:test";
import assert from "node:assert/strict";
import {
  ANSWER_LABELS,
  FINDER_DEFAULT_ANSWERS,
  FINDER_QUESTIONS,
  buildFinderPayload,
  displayValue,
  nextFinderStep,
  preserveBackendOrder,
  previousFinderStep,
  validateFinderStep,
} from "../src/config/paddleFinder.js";

const validAnswers = () => ({
  ...FINDER_DEFAULT_ANSWERS,
  skill_level: "INTERMEDIATE",
  play_style: "BALANCED",
  sport_background: "NONE",
  primary_priority: "REACH",
  weight_preference: "MEDIUM",
  budget_vnd: "8000000",
});

test("questionnaire maps exactly six backend fields and approved enums", () => {
  assert.deepEqual(FINDER_QUESTIONS.map((item) => item.key), [
    "skill_level", "play_style", "sport_background", "primary_priority", "weight_preference", "budget_vnd",
  ]);
  assert.equal(ANSWER_LABELS["skill_level.UNSURE"], "Chưa xác định");
  assert.equal(ANSWER_LABELS["weight_preference.NO_PREFERENCE"], "Không ưu tiên");
});

test("step validation and next/back navigation preserve answers", () => {
  const answers = validAnswers();
  assert.equal(validateFinderStep(0, { ...answers, skill_level: "" }).length > 0, true);
  assert.equal(validateFinderStep(5, { ...answers, budget_vnd: "0" }).length > 0, true);
  assert.equal(validateFinderStep(5, answers), "");
  assert.equal(nextFinderStep(5), 6);
  assert.equal(nextFinderStep(6), 6);
  assert.equal(previousFinderStep(0), 0);
  assert.equal(previousFinderStep(4), 3);
  assert.equal(answers.primary_priority, "REACH");
});

test("request payload uses backend contract and integer VND", () => {
  assert.deepEqual(buildFinderPayload(validAnswers()), {
    answers: {
      skill_level: "INTERMEDIATE", play_style: "BALANCED", sport_background: "NONE",
      primary_priority: "REACH", weight_preference: "MEDIUM", budget_vnd: 8000000,
    },
    top_k: 5,
  });
});

test("results keep backend ordering and null is not rendered as zero", () => {
  const input = [{ product_id: 21 }, { product_id: 7 }, { product_id: 18 }];
  const output = preserveBackendOrder(input);
  assert.deepEqual(output.map((item) => item.product_id), [21, 7, 18]);
  assert.notEqual(output, input);
  assert.equal(displayValue(null), "Chưa có dữ liệu");
  assert.equal(displayValue(0), "0");
});
