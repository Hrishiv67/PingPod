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

test("the script fits inside five minutes at your recorded pace, with room for pauses", async () => {
  const { BEATS, beatSecs } = await import("../src/studio/beats.ts");
  const at = (wpm: number) => BEATS.reduce((t, b) => t + beatSecs(b, wpm), 0);
  // the second take ran at about 175 to 190 words a minute
  assert.ok(at(155) <= 306, `runs ${at(155).toFixed(1)} s at 155 words a minute`);
  assert.ok(at(175) <= 282, `runs ${at(175).toFixed(1)} s at 175 words a minute`);
  assert.ok(at(180) <= 277, `runs ${at(180).toFixed(1)} s at 180 words a minute`);
  // the words you can skip are really in their lines, and buy back a few seconds
  const skips = BEATS.flatMap((b) => (b.skip ?? []).map((w) => ({ b, w })));
  for (const { b, w } of skips) assert.ok(b.say.includes(w), `${b.id}: "${w}" is in its line`);
  assert.ok(skips.length >= 3);
});

test("every slide line arrives on a word you actually say", async () => {
  const { BEATS, cardCues, saidAt } = await import("../src/studio/beats.ts");
  for (const b of BEATS) for (const w of cardCues(b.card)) assert.notEqual(saidAt(b.say, w, 155), null, `${b.id}: "${w}" is in its line`);
  // and in order down the slide
  for (const b of BEATS.filter((x) => x.card && x.card.kind !== "me")) {
    const times = cardCues(b.card).map((w) => saidAt(b.say, w, 155)!);
    for (let n = 1; n < times.length; n++) assert.ok(times[n] >= times[n - 1], `${b.id}: line ${n + 1} comes after line ${n}`);
  }
});

test("the script covers everything the judges look for, from scratch, without naming the judging", async () => {
  const { BEATS, SECTIONS } = await import("../src/studio/beats.ts");
  const said = BEATS.map((b) => b.say.replaceAll("**", "").toLowerCase());
  const all = said.join(" ");
  const has = (w: string) => assert.ok(all.includes(w), `says "${w}"`);
  // the brand and its guests
  for (const w of ["luxury", "my own survey of 15 travellers", "eight of nine", "affluent", "through the reef", "impact fund", "earth lab"]) has(w);
  // the issues, and the trends
  for (const w of ["8 percent", "marine conservation", "97 percent", "84 percent", "booking sites take", "wellness-minded", "without the homework", "31 percent", "93 percent", "four in ten", "regulators", "short-staffed"]) has(w);
  // research, and the concept
  for (const w of ["my research", "every room earn its own", "underlying objective", "raising awareness", "involving every guest", "changing perception and behaviour"]) has(w);
  // the stay, live
  for (const w of ["reserves a real baby coral for our room", "mango is ours", "count themselves", "guests copy guests", "reef receipt", "photograph each nursery tree"]) has(w);
  // impact, and how it's measured
  for (const w of ["impact on each stakeholder", "learn how a stay helps a reef", "the hotel gets green claims backed by real counts", "hotel employees", "reef training", "the wider community", "island schools", "engagement", "perception", "one in twenty"]) has(w);
  // what's new (one connected system), and why it's Six Senses
  for (const w of ["creative and innovative", "one connected system", "daily routines count each choice", "follows you home", "yourself", "others", "the world", "every guest can join", "without a phone"]) has(w);
  // delivery and feasibility
  for (const w of ["delivery and feasibility", "sustainability manager", "25 dollars", "paid by the impact fund, free to guests", "month one", "300-coral pilot", "one joining stay in twenty", "saves about 40,000 dollars a year in booking-site fees", "if a coral dies"]) has(w);
  // the interactive reef, and your own survey, said out loud
  for (const w of ["i ran my own survey", "would pay 10 percent more", "the whole reef is interactive", "its job on the reef"]) has(w);
  // no colons in anything you read aloud: they trip the reader
  for (const b of BEATS) assert.ok(!b.say.includes(":"), `${b.id}: no colon in the line`);
  // nothing that overclaims, or talks about the judging
  const shown = BEATS.flatMap((b) => [b.say, b.lower ?? "", JSON.stringify(b.card ?? {})].map((x) => x.toLowerCase()));
  for (const x of shown) for (const bad of ["rubric", "criteria", "criterion", "no download", "zero staff", "twin"]) assert.ok(!x.includes(bad), `"${bad}" in: ${x}`);
  for (const x of said) for (const bad of ["proof", "lobby", "17 percent", "every guest earn", "live dashboard", "repaid", "covers the year", "pays for a year of corals", "nearly matches", "spends only", "if one dies"]) assert.ok(!x.includes(bad), `"${bad}" said in: ${x}`);
  // every section has a step, and the title of each is sentence case
  for (let n = 1; n < SECTIONS.length; n++) assert.ok(BEATS.some((b) => b.section === n), `section ${n} has a step`);
  for (const t of SECTIONS.slice(1)) assert.equal(t[0], t[0].toUpperCase(), t), assert.ok(t.slice(1) === t.slice(1).replace(/[A-Z]{2,}/g, ""), `${t} is sentence case`);
});

test("you open and close the video yourself, and every figure carries its source", async () => {
  const { BEATS } = await import("../src/studio/beats.ts");
  assert.equal(BEATS[0].card?.kind, "me");
  assert.equal(BEATS[BEATS.length - 2].card?.kind, "me");
  assert.equal(BEATS[BEATS.length - 1].card?.kind, "end");
  for (const b of BEATS) if (b.card?.kind === "facts") for (const f of b.card.items) assert.ok(f.source.length > 3, `${b.id}: ${f.line} has a source`);
  const money = BEATS.find((b) => b.id === "money")?.card;
  assert.ok(money?.kind === "strips" && money.strips.length === 2, "the money and the risks");
  // the demo: one shot of the phone over the reef screen, from the room card to the Earth Lab
  const demo = ["checkin", "refill", "towels", "host"].map((id) => BEATS.find((b) => b.id === id));
  assert.deepEqual(demo.map((b) => b?.layout), ["pip", "pip", "pip", "pip"]);
  assert.equal(demo[0]?.prop, "roomcard");
  assert.equal(BEATS.find((b) => b.id === "objective")?.setup, "prepare");
  assert.equal(BEATS.find((b) => b.id === "host")?.setup, "ray");
  assert.equal(BEATS.find((b) => b.id === "stake-guests")?.setup, "lapse");
  assert.equal(BEATS.find((b) => b.id === "stake-guests")?.overlay, "email");
  assert.equal(BEATS.find((b) => b.id === "targets")?.laptop, "impact");
  assert.ok(BEATS.some((b) => b.card?.kind === "panel" && b.card.map), "a map shows where Grenada is");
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
