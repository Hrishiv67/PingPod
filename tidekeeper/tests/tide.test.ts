import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HIGH_WATER_REF,
  TIDE_PERIOD_MS,
  ago,
  dayKey,
  formatTime,
  isTurtleNight,
  isTurtleSeason,
  nextHigh,
  nextLow,
  partOfDay,
  tideLevel,
  tideRising,
} from "../src/lib/tide.ts";

const H = 3_600_000;

test("high water is 1, low water is 0", () => {
  assert.equal(tideLevel(HIGH_WATER_REF), 1);
  assert.ok(Math.abs(tideLevel(HIGH_WATER_REF + TIDE_PERIOD_MS / 2)) < 1e-9);
});

test("falling after high water, rising after low water", () => {
  assert.equal(tideRising(HIGH_WATER_REF + H), false);
  assert.equal(tideRising(HIGH_WATER_REF + TIDE_PERIOD_MS / 2 + H), true);
});

test("next low and next high are in the future and half a cycle apart", () => {
  const t = HIGH_WATER_REF + 2 * H;
  const low = nextLow(t);
  const high = nextHigh(t);
  assert.ok(low > t && high > t);
  assert.equal(low, HIGH_WATER_REF + TIDE_PERIOD_MS / 2);
  assert.equal(high - low, TIDE_PERIOD_MS / 2);
});

test("turtle nights: May to October, 10 pm to 6 am Eastern", () => {
  const julyNight = Date.UTC(2026, 6, 15, 3, 0); // 11 pm EDT, Jul 14
  const julyDay = Date.UTC(2026, 6, 15, 16, 0); // noon EDT
  const decNight = Date.UTC(2026, 11, 4, 4, 0); // 11 pm EST, Dec 3
  assert.equal(isTurtleSeason(julyDay), true);
  assert.equal(isTurtleNight(julyNight), true);
  assert.equal(isTurtleNight(julyDay), false);
  assert.equal(isTurtleNight(decNight), false);
});

test("resort time is Eastern", () => {
  const t = Date.UTC(2026, 11, 3, 14, 12); // 9:12 am EST
  assert.equal(formatTime(t), "9:12 am");
  assert.equal(partOfDay(t), "morning");
  assert.equal(dayKey(Date.UTC(2026, 11, 4, 3, 0)), "2026-12-03"); // 10 pm EST is still the 3rd
});

test("ago reads naturally", () => {
  const now = Date.UTC(2026, 11, 3, 20, 0);
  assert.equal(ago(now - 20_000, now), "just now");
  assert.equal(ago(now - 12 * 60_000, now), "12 min ago");
  assert.equal(ago(now - 3 * H, now), "3 h ago");
});
