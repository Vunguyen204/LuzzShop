import test from "node:test";
import assert from "node:assert/strict";
import { technicalRows } from "../src/pages/productDetailPage/technicalRows.js";

test("technical rows label and format average and range separately", () => {
  assert.deepEqual(technicalRows({
    average_weight_g: "230.50", static_weight_min_g: "218", static_weight_max_g: "240",
    paddle_shape: "WIDEBODY", face_material: null, core_thickness_mm: "16.00",
    score_rationale: "internal", swing_weight: 123,
  }), [
    ["Độ dày lõi", "16 mm"],
    ["Trọng lượng trung bình", "230,5 g"],
    ["Khoảng trọng lượng", "218–240 g"],
    ["Hình dáng vợt", "Mặt rộng"],
  ]);
});

test("a known weight bound is not presented as a complete range", () => {
  assert.deepEqual(technicalRows({ static_weight_max_g: 235 }), [["Trọng lượng tối đa", "235 g"]]);
  assert.deepEqual(technicalRows({ core_material: null, paddle_shape: "" }), []);
});
