import { test } from "node:test";
import assert from "node:assert/strict";
import * as m from "./metrics.ts";

test("age on day 0 is 1, and stars per day uses a floor of 3", () => {
  assert.equal(m.ageDays("2026-11-28T10:00:00Z", "2026-11-28"), 1);
  assert.equal(m.ageDays("2026-11-20T23:59:59Z", "2026-11-28"), 8);
  assert.equal(m.starsPerDay(900, 1), 300);
  assert.equal(m.starsPerDay(900, 9), 100);
});

test("window boundaries", () => {
  assert.equal(m.windowStart("2026-11-28", "12m"), "2025-11-28");
  assert.equal(m.windowStart("2026-11-28", "30d"), "2026-10-29");
  assert.equal(m.windowStart("2028-02-29", "12m"), "2027-02-28");
  assert.equal(m.windowStart("2026-03-01", "30d"), "2026-01-30");
});

test("gain: tracked, created inside window, untracked", () => {
  assert.equal(m.gain(1500, "2026-01-01", "2026-11-28", 7, 1000), 500);
  assert.equal(m.gain(800, "2026-11-25T00:00:00Z", "2026-11-28", 7, undefined), 800);
  assert.equal(m.gain(800, "2026-01-01", "2026-11-28", 7, undefined), null);
});

test("rank change", () => {
  assert.equal(m.rankChange(3, 6), 3);
  assert.equal(m.rankChange(6, 3), -3);
  assert.equal(m.rankChange(6, undefined), null);
});

test("fork ratio threshold never below 0.5", () => {
  const ratios = Array.from({ length: 1000 }, (_, i) => i / 10000); // max 0.0999
  assert.equal(m.forkRatioThreshold(ratios), 0.5);
  assert.ok(m.unusualForkRatio(117000, 200000, 0.5));
  assert.ok(!m.unusualForkRatio(50, 200, 0.5));
});

test("star spike needs 14 days and beats both bars", () => {
  const flat = Array(14).fill(100);
  assert.equal(m.starSpike(5000, flat.slice(1)), false);
  assert.equal(m.starSpike(1999, flat), false);
  assert.equal(m.starSpike(2001, flat), true);
  assert.equal(m.starSpike(4000, Array(14).fill(1000)), false);
});

test("leaving soon at 351 days", () => {
  assert.ok(m.leavingSoon("2025-12-12", "2026-11-28"));
  assert.ok(!m.leavingSoon("2025-12-13", "2026-11-28"));
});
