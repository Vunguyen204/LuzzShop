import test from "node:test";
import assert from "node:assert/strict";
import { canAutoplay, heroSlides, HERO_INTERVAL_MS, swipeDirection, wrapSlide } from "../src/components/banner/slides.js";

test("three slides wrap in both directions and keep the existing storefront destinations", () => {
  assert.equal(heroSlides.length, 3);
  assert.equal(wrapSlide(-1, heroSlides.length), 2);
  assert.equal(wrapSlide(3, heroSlides.length), 0);
  assert.deepEqual(heroSlides[0].ctas.map(({ to }) => to), ["/products"]);
  assert.deepEqual(heroSlides[1].ctas.map(({ to }) => to), ["/paddle-finder", "/products?search=vot"]);
  assert.equal(heroSlides[1].ctas[1].category, "paddle");
  assert.deepEqual(heroSlides[2].ctas.map(({ to }) => to), ["/saleoff"]);
  assert.equal(HERO_INTERVAL_MS, 6000);
});

test("autoplay pauses during interaction, manual pause and reduced motion", () => {
  assert.equal(canAutoplay({}), true);
  for (const key of ["paused", "hovered", "focused", "reducedMotion"]) {
    assert.equal(canAutoplay({ [key]: true }), false);
  }
});

test("touch gesture accepts horizontal swipes and ignores short and vertical gestures", () => {
  const anchor = { clientX: 100, clientY: 100 };
  assert.equal(swipeDirection(anchor, { clientX: 40, clientY: 103 }), 1);
  assert.equal(swipeDirection(anchor, { clientX: 151, clientY: 103 }), -1);
  assert.equal(swipeDirection(anchor, { clientX: 70, clientY: 100 }), 0);
  assert.equal(swipeDirection(anchor, { clientX: 40, clientY: 30 }), 0);
});
