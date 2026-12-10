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

test("the reef tours stop only on things the field guide knows, and the sea life in the order it comes back", async () => {
  const { BEATS, tourStops } = await import("../src/studio/beats.ts");
  const { GUIDE } = await import("../src/reef3d/guide.ts");
  for (const b of BEATS.filter((x) => x.tour)) {
    for (const mine of [417, null]) {
      const stops = tourStops(b.tour!, mine);
      assert.ok(stops.length >= 2, `${b.id} has stops`);
      for (const s of stops) {
        assert.ok(s.shot, `${b.id}: every stop moves the camera`);
        assert.ok(s.ms > 0);
        if (s.info) assert.ok(GUIDE[s.info.id], `${b.id}: ${s.info.id} is in the field guide`);
        if (s.info?.tag !== undefined) assert.equal(s.info.tag, mine);
      }
    }
  }
  const life = tourStops("life", 417).flatMap((s) => (s.info?.swimmer ? [s.info.swimmer] : []));
  assert.deepEqual(life, UNLOCKS.slice(0, 4).map((u) => u.step));
});

test("the script fits inside five minutes and speaks every judged part in its own words, in order", async () => {
  const { BEATS, beatSecs, SECTIONS } = await import("../src/studio/beats.ts");
  const total = BEATS.reduce((t, b) => t + beatSecs(b, 155), 0);
  assert.ok(total <= 298, `runs ${total.toFixed(1)} s at 155 words a minute`);
  for (let n = 2; n < SECTIONS.length; n++) assert.ok(BEATS.some((b) => b.section === n), `section ${n} has a step`);
  const said = BEATS.map((b) => b.say.replaceAll("**", "").toLowerCase());
  const at = (phrase: string) => said.findIndex((s) => s.includes(phrase));
  // the judging form's rows, in the form's own words and order (never named as a rubric)
  const parts = [
    "the hospitality brand i selected, and its guests' profile",
    "environmental sustainability issues in hospitality and tourism",
    "current issues and trends in the hotel and lodging industry",
    "proposed experience and its underlying objective",
    "impact amongst stakeholders",
    "research into hospitality sustainability practices",
    "creative and innovative",
    "authentically reflects the brand's identity",
    "encourages guest participation",
    "the design of its delivery, and its feasibility",
  ];
  for (const p of parts) assert.ok(at(p) >= 0, `says "${p}"`);
  assert.deepEqual([...parts].sort((a, b) => at(a) - at(b)), parts, "in the order of the judging form");
  for (const who of ["guests", "hotel employees", "the wider community"]) assert.ok(at(who) >= 0, `names ${who}`);
  for (const w of ["marine conservation", "objective", "measure"]) assert.ok(at(w) >= 0, `says "${w}"`);
  // the presentation never talks about the judging itself, and Tidekeeper is an app
  const shown = BEATS.flatMap((b) => [b.say, b.lower ?? "", JSON.stringify(b.card ?? {})].map((s) => s.toLowerCase()));
  for (const s of shown) {
    for (const bad of ["criterion", "criteria", "rubric", "no app", "web page"]) assert.ok(!s.includes(bad), `"${bad}" in: ${s}`);
  }
  assert.ok(said.some((s) => s.includes("tidekeeper app")), "calls it the Tidekeeper app");
  // what's real and what's on screen is plain within the first half minute
  const how = BEATS.findIndex((b) => b.id === "how");
  const before = BEATS.slice(0, how).reduce((t, b) => t + beatSecs(b, 155), 0);
  assert.ok(before < 30, `how it works starts at ${before.toFixed(0)} s`);
  for (const w of ["real", "3d twin", "divers plant"]) assert.ok(said[how].includes(w), `how it works says "${w}"`);
  assert.ok(said.some((s) => s.includes("photograph each tagged coral")), "says who takes the photos");
  // where Grenada is, on a map
  assert.ok(BEATS.some((b) => b.card?.kind === "map"), "a map shows where Grenada is");
  // the year plays as the impact begins; the targets are on the reef team's live dashboard
  assert.equal(BEATS.find((b) => b.id === "stake-guests")?.setup, "lapse");
  assert.equal(BEATS.find((b) => b.id === "targets")?.laptop, "impact");
  // the demo is one shot: the phone over the lobby, from check-in to the Earth Lab
  const demo = ["checkin", "refill", "towels", "host"].map((id) => BEATS.find((b) => b.id === id)?.layout);
  assert.deepEqual(demo, ["pip", "pip", "pip", "pip"]);
  // captions are plain lines
  for (const b of BEATS) if (b.lower !== undefined) assert.equal(typeof b.lower, "string");
});

test("the map is baked from real coastlines, with Grenada on it", async () => {
  const { MAP } = await import("../src/studio/mapData.ts");
  assert.ok(MAP.land.length > 2000, "the land is drawn");
  assert.match(MAP.grenada, /^M\d/);
  const [x, y] = MAP.pin;
  assert.ok(x > 1200 && x < 1700 && y > 600 && y < 950, `Grenada sits bottom right, clear of the edges: ${x}, ${y}`);
  const [fx, fy] = MAP.from;
  assert.ok(fx < x && fy < y, "Florida is up and to the left of Grenada");
});
