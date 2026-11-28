import { test } from "node:test";
import assert from "node:assert/strict";
import { badgeSvg, badgeValue } from "./badge.ts";

test("badgeValue prefers the 12-month rank, then 30 days", () => {
  const lists = { "12m": [5, 6], "30d": [7, 5] };
  assert.equal(badgeValue(6, lists), "#2 · 12 months");
  assert.equal(badgeValue(7, lists), "#1 · 30 days");
  assert.equal(badgeValue(9, lists), "not in top 100");
  assert.equal(badgeValue(undefined, lists), "not in top 100");
});

test("badgeSvg escapes text", () => {
  assert.match(badgeSvg("a<b"), /a&lt;b/);
  assert.doesNotMatch(badgeSvg("a<b"), /a<b/);
});
