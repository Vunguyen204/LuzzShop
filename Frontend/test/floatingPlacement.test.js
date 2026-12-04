import test from "node:test";
import assert from "node:assert/strict";
import { clearFloatingBottom } from "../src/components/chatbotWidget/floatingPlacement.js";

const floating = { left: 308, right: 364, bottom: 832, height: 108 };
const bounds = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top });

test("leaves the launcher at its default position when controls are outside the lane", () => {
  assert.equal(clearFloatingBottom(floating, [bounds(16, 780, 200, 825)], 50), 832);
});

test("lifts the launcher and Back to Top above neighboring purchase controls", () => {
  const controls = [bounds(300, 680, 353, 720), bounds(20, 772, 355, 820)];
  assert.equal(clearFloatingBottom(floating, controls, 50), 674);
});

test("returns no fixed placement when the remaining position would overlap the sticky header", () => {
  assert.equal(clearFloatingBottom(floating, [bounds(308, 140, 355, 832)], 48), null);
});
