import { test } from "node:test";
import assert from "node:assert/strict";
import { UNLOCKS } from "../src/lib/actions.ts";
import { resortClock } from "../src/lib/clock.ts";
import {
  askFor,
  dueRounds,
  getMe,
  getSnapshot,
  resortNow,
  runRounds,
  scanCode,
  seaLife,
  startStay,
  STUDIO_CLOCK_RATE,
  studioGuestTill,
  studioPrepare,
  studioRayNow,
  studioRayReady,
  todayFor,
  updateMyStay,
  weekTotal,
} from "../src/lib/store.ts";
import { DONE_KEY, TakeLog, TILL, towelsCounted } from "../src/studio/take.ts";

// Node has no localStorage: the store lives in memory. Real time is moved by hand.
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
const wait = (ms: number) => void (skew += ms);
const MIN = 60_000;
const RAY = UNLOCKS.find((u) => u.step === "ray")!;
const week = () => weekTotal(getSnapshot().state, resortNow());
const today = () => todayFor(getSnapshot().state, getSnapshot().state.stays.find((s) => s.id === getMe())!, resortNow()).today.map((s) => s.action.id);

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

test("each step's setup runs once a take, survives a reload, and starts again on a new take", () => {
  const store = memory();
  const take = new TakeLog(store);
  assert.equal(take.claim("objective"), true);
  assert.equal(take.claim("objective"), false, "back and forward again: nothing extra");
  take.claim("host");
  take.claim(TILL);
  // a reload reads the same list back
  const again = new TakeLog(store);
  assert.ok(again.has("objective") && again.has("host") && again.has(TILL));
  // a fresh guest at "objective": what came after it sets up again
  again.forget(["host", TILL]);
  assert.deepEqual(again.list, ["objective"]);
  again.clear();
  assert.deepEqual(new TakeLog(store).list, []);
  // a broken saved list doesn't stop the studio
  store.setItem(DONE_KEY, "{not json");
  assert.deepEqual(new TakeLog(store).list, []);
});

test("the studio's clock holds the morning for a long take, and still moves forward", () => {
  studioPrepare();
  const start = resortNow();
  assert.ok(Math.abs(resortClock(start).hour - 10) < 0.01, `starts at 10 am, not ${resortClock(start).hour}`);
  const me = startStay();
  updateMyStay({ coralName: "Mango", pace: "some" });
  assert.deepEqual(today().sort(), ["earth-lab", "refill", "towels"]);
  // half an hour of real time with pauses, then a whole day of rehearsing
  for (const gap of [30 * MIN, 8 * 60 * MIN]) {
    const before = resortNow();
    wait(gap);
    const now = resortNow();
    assert.ok(now > before, "time still goes forward");
    assert.ok(now - before <= gap * STUDIO_CLOCK_RATE + 1);
    assert.ok(resortClock(now).hour < 10.5, `still morning: ${resortClock(now).hour}`);
    assert.deepEqual(today().sort(), ["earth-lab", "refill", "towels"], "refill, towels and Earth Lab are still on Today");
  }
  // events keep their order
  const a = scanCode("POOL");
  wait(2000);
  const b = askFor("towels")!;
  assert.ok(a.ok && b.at > a.log.at);
  // housekeeping's round still takes a few real seconds, however slow the resort's clock
  assert.deepEqual(dueRounds(getSnapshot().state, resortNow()), []);
  wait(3000);
  assert.equal(runRounds(), 0);
  wait(1100);
  assert.equal(runRounds(), 1);
  assert.ok(towelsCounted(getSnapshot().state.logs, me.id));
  assert.equal(towelsCounted(getSnapshot().state.logs, null), false);
});

test("arriving at the host step leaves the eagle ray one short; the Earth Lab card brings it", () => {
  // the take so far: a refill, the towels and another guest's lionfish (above, and here)
  assert.ok(studioGuestTill());
  assert.ok(week() < RAY.at);
  assert.equal(studioRayReady(), true);
  assert.equal(week(), RAY.at - 1);
  assert.equal(seaLife(getSnapshot().state, resortNow()).reached, 3);
  const card = scanCode("EARTHLAB", "earth-lab");
  assert.ok(card.ok, "the Earth Lab card counts");
  const life = seaLife(getSnapshot().state, resortNow());
  assert.equal(life.reached, 4, "the eagle ray is back");
  // once it's back, the step and R leave it alone (R never brings the spawning)
  assert.equal(studioRayReady(), false);
  const total = week();
  assert.equal(studioRayNow(), false);
  assert.equal(week(), total);
});

test("R brings the ray when it isn't back yet, and only the ray", () => {
  studioPrepare();
  startStay();
  assert.equal(seaLife(getSnapshot().state, resortNow()).reached, 3);
  assert.equal(studioRayNow(), true);
  assert.equal(seaLife(getSnapshot().state, resortNow()).reached, 4);
  assert.equal(week(), RAY.at);
  assert.equal(studioRayNow(), false);
  assert.equal(seaLife(getSnapshot().state, resortNow()).reached, 4);
});

test("a fresh studio take forgets the last one's clock and boost", () => {
  studioPrepare();
  const s = getSnapshot().state;
  assert.equal(s.settings.boost, 0);
  assert.equal(s.settings.simulate, false);
  assert.equal(s.settings.pin?.rate, STUDIO_CLOCK_RATE);
  assert.equal(getMe(), null, "the phone checks a new guest in");
});
