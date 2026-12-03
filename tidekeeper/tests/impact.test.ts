import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSqft, progress, sqftFromBushels, sqftInWords, SQFT_PER_BUSHEL } from "../src/lib/impact.ts";
import { ACTIONS } from "../src/lib/data.ts";

test("SCORE rate: 3 bushels build 10 square feet", () => {
  assert.equal(Math.round(sqftFromBushels(3) * 1000) / 1000, 10);
  assert.equal(SQFT_PER_BUSHEL, 10 / 3);
});

test("formatSqft keeps one decimal under 10 and groups thousands", () => {
  assert.equal(formatSqft(0.333), "0.3");
  assert.equal(formatSqft(3.333), "3.3");
  assert.equal(formatSqft(12.4), "12");
  assert.equal(formatSqft(1543.2), "1,543");
  assert.equal(formatSqft(0), "0");
});

test("sqftInWords picks a picture you can hold in your head", () => {
  assert.equal(sqftInWords(0), "nothing yet");
  assert.equal(sqftInWords(0.5), "part of a floor tile");
  assert.equal(sqftInWords(1), "about one floor tile");
  assert.equal(sqftInWords(3.3), "about three floor tiles");
  assert.equal(sqftInWords(320), "about two parking spaces");
  assert.equal(sqftInWords(5616), "about 2 tennis courts");
});

test("progress is clamped to 0..1", () => {
  assert.equal(progress(50, 100), 0.5);
  assert.equal(progress(150, 100), 1);
  assert.equal(progress(-5, 100), 0);
  assert.equal(progress(5, 0), 0);
});

test("every action has a plain line, a positive rate and a valid level", () => {
  for (const a of ACTIONS) {
    assert.ok(a.line.length > 10, a.id);
    assert.ok(a.bushels > 0 && a.bushels <= 1, a.id);
    assert.ok(["light", "some", "hands"].includes(a.level), a.id);
    assert.ok(!/unlock|elevate|seamless/i.test(a.title + a.line), a.id);
  }
});
