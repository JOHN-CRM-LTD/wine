// Run from the repository root: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeThumbMetrics } from "../js/scrollbars.js";

test("hides the thumb when content fits or the rail has no height", () => {
  assert.deepEqual(computeThumbMetrics(800, 800, 800, 0), {
    visible: false, size: 0, travel: 0, position: 0, range: 0
  });
  assert.deepEqual(computeThumbMetrics(800, 800, 801, 0), {
    visible: false, size: 0, travel: 0, position: 0, range: 0
  });
  assert.deepEqual(computeThumbMetrics(0, 800, 2400, 0), {
    visible: false, size: 0, travel: 0, position: 0, range: 0
  });
});

test("sizes the thumb proportionally and maps scroll progress", () => {
  const top = computeThumbMetrics(1000, 1000, 5000, 0);
  assert.equal(top.visible, true);
  assert.equal(top.size, 200);
  assert.equal(top.travel, 800);
  assert.equal(top.range, 4000);
  assert.equal(top.position, 0);

  const mid = computeThumbMetrics(1000, 1000, 5000, 2000);
  assert.equal(mid.position, 400);

  const end = computeThumbMetrics(1000, 1000, 5000, 4000);
  assert.equal(end.position, 800);
});

test("enforces minimum thumb size and never exceeds rail height", () => {
  const veryLong = computeThumbMetrics(500, 500, 50000, 0);
  assert.equal(veryLong.visible, true);
  assert.equal(veryLong.size, 28);
  assert.equal(veryLong.travel, 472);

  const tinyRail = computeThumbMetrics(16, 200, 1000, 400);
  assert.equal(tinyRail.visible, true);
  assert.equal(tinyRail.size, 16);
  assert.equal(tinyRail.travel, 0);
  assert.equal(tinyRail.position, 0);
});

test("clamps negative and over-range scroll offsets from rubber-band overscroll", () => {
  const aboveTop = computeThumbMetrics(1000, 1000, 4000, -120);
  assert.equal(aboveTop.position, 0);

  const belowBottom = computeThumbMetrics(1000, 1000, 4000, 3500);
  assert.equal(belowBottom.position, belowBottom.travel);
});
