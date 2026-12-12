import { test } from "node:test";
import assert from "node:assert/strict";
import { ACTION_BY_ID, ACTIONS, HOST_CARDS, SYSTEMS, coralGrowth, stageOf, suggestNames, unlocksFor, UNLOCKS } from "../src/lib/actions.ts";
import { isNestingSeason, nightAmount, sessionLabel } from "../src/lib/clock.ts";
import { clearPhotos, fitWithin, keepPhoto, MAX_BYTES, MAX_PHOTOS, photoCount, photoSrc } from "../src/lib/photos.ts";
import {
  askFor,
  cancel,
  dueRounds,
  feed,
  getSnapshot,
  impact,
  isEarned,
  nextSeaLife,
  perception,
  participation,
  pointsOf,
  reefNow,
  resortNow,
  ROUND_MS,
  runRounds,
  scanCode,
  scanStation,
  seaLife,
  seed,
  setSettings,
  startStay,
  studioTill,
  systemReport,
  systemsToday,
  todayFor,
  updateMyStay,
  weekTotal,
} from "../src/lib/store.ts";

// Node has no localStorage here; the store and photos live in memory, as in a private tab.
const TWO_PM_GRENADA = Date.UTC(2026, 11, 3, 18, 0);
const later = (ms: number) => setSettings({ clockOffsetMs: getSnapshot().state.settings.clockOffsetMs + ms });

test("the seed is a believable week where everything counted itself", () => {
  const s = seed(TWO_PM_GRENADA);
  assert.ok(s.stays.length >= 30);
  assert.ok(s.stays.every((st) => st.tag > 0));
  // most guests have joined, not all: nobody who hasn't named a coral has done anything
  const named = s.stays.filter((st) => st.coralName).length / s.stays.length;
  assert.ok(named > 0.6 && named < 0.9, `share joined ${named}`);
  const unnamed = new Set(s.stays.filter((st) => !st.coralName).map((st) => st.id));
  assert.ok(s.logs.every((l) => !unnamed.has(l.stayId)));
  const part = participation(s, TWO_PM_GRENADA);
  assert.ok(part > 0.5 && part < 0.9, `participation ${part}`);
  // one coral per room: everyone in a party shares its tag, and no two rooms share one
  const tagOf = new Map<string, number>();
  for (const st of s.stays) {
    assert.equal(tagOf.get(st.partyId) ?? st.tag, st.tag, "a room has one coral");
    tagOf.set(st.partyId, st.tag);
  }
  assert.equal(new Set(tagOf.values()).size, tagOf.size, "rooms' tags are unique");
  assert.ok(s.logs.every((l) => l.at <= s.seededAt));
  // nothing waits on a person: every log is grown, or towels waiting for this morning's round
  assert.ok(s.logs.every((l) => l.status === "grown" || ACTION_BY_ID[l.actionId]?.ask), "only round requests wait");
  // and the reef team's feed says what counted each one
  const sources = new Set(systemsToday(s, TWO_PM_GRENADA).map((x) => x.source.split(" · ")[0]));
  assert.ok(sources.has("Water station") && sources.has("Host card"), [...sources].join(", "));
});

test("the seeded week has the hawksbill back, with the eagle ray close", () => {
  const s = seed(TWO_PM_GRENADA);
  const life = seaLife(s, TWO_PM_GRENADA);
  assert.equal(life.reached, 3);
  assert.equal(life.next?.name, "Spotted eagle ray");
  assert.equal(life.next?.left, 8);
  // and the year's planting is well under way
  const reef = reefNow(s, TWO_PM_GRENADA);
  assert.equal(reef.planted, 186);
  assert.ok(reef.year > 0.6 && reef.year < 0.63);
  assert.ok(reef.week > 0.7 && reef.week < 0.75);
});

test("growth stages and how grown the coral looks", () => {
  assert.deepEqual(stageOf(0), { index: 0, name: "Fragment", next: { name: "Sprouting", left: 1 } });
  assert.equal(stageOf(2).name, "Sprouting");
  assert.deepEqual(stageOf(2).next, { name: "Branching", left: 1 });
  assert.equal(stageOf(6).name, "Thriving");
  assert.equal(stageOf(12).name, "Ready for the reef");
  assert.equal(stageOf(12).next, undefined);
  let last = -1;
  for (let p = 0; p <= 12; p += 0.5) {
    const g = coralGrowth(p);
    assert.ok(g >= last && g <= 1, `growth never shrinks (${p})`);
    last = g;
  }
  assert.equal(coralGrowth(10), 1);
});

test("sea life comes back at each threshold", () => {
  assert.equal(unlocksFor(UNLOCKS[0].at - 1).reached, 0);
  assert.equal(unlocksFor(UNLOCKS[0].at).reached, 1);
  assert.equal(unlocksFor(UNLOCKS[4].at - 1).reached, 4);
  assert.deepEqual(unlocksFor(UNLOCKS[4].at), { reached: 5, next: undefined });
});

test("three names to choose from, none already taken", () => {
  const names = suggestNames(417, ["Nutmeg"]);
  assert.equal(names.length, 3);
  assert.equal(new Set(names).size, 3);
  assert.ok(!names.includes("Nutmeg"));
});

test("a guest starts a stay, names their coral and picks a pace", () => {
  const me = startStay();
  assert.equal(me.first, "Avery");
  assert.equal(me.live, true);
  assert.equal(me.coralName, null);
  updateMyStay({ coralName: "  Nutmeg  ", pace: "some" });
  const mine = getSnapshot().state.stays.find((s) => s.id === me.id)!;
  assert.equal(mine.coralName, "Nutmeg");
  assert.equal(mine.pace, "some");
  const room = getSnapshot().state.stays.filter((s) => s.partyId === me.partyId);
  assert.equal(room.length, 2);
  // one coral per room: the companion shares its tag and name, and the card only reserved it
  assert.ok(room.every((s) => s.tag === me.tag && s.coralName === "Nutmeg"), "the room shares one coral");
  updateMyStay({ coralColor: 3 });
  assert.ok(getSnapshot().state.stays.filter((s) => s.partyId === me.partyId).every((s) => s.coralColor === 3));
  assert.ok(!getSnapshot().state.logs.some((l) => room.some((s) => s.id === l.stayId)), "nobody in the room has done anything yet");
  assert.equal(isEarned(getSnapshot().state, me.id), false, "reserved, not earned");
  assert.equal(startStay().id, me.id, "starting again returns the same stay");
});

test("a room's first counted good thing earns its coral, and the reef screen says so", () => {
  const s = seed(TWO_PM_GRENADA);
  const now = TWO_PM_GRENADA;
  const party = s.parties.find((p) => s.stays.filter((st) => st.partyId === p.id && st.coralName && st.arrived < now && st.departs > now).length >= 2)!;
  const [a, b] = s.stays.filter((st) => st.partyId === party.id);
  const ids = new Set([a.id, b.id, ...s.stays.filter((st) => st.partyId === party.id).map((st) => st.id)]);
  const bare = { ...s, logs: s.logs.filter((l) => !ids.has(l.stayId)) };
  assert.equal(isEarned(bare, a.id), false);
  const refill = ACTION_BY_ID.refill;
  const first = { id: "earn", stayId: b.id, actionId: "refill", at: now - 1000, status: "grown" as const, growth: refill.growth, station: "POOL", resolvedAt: now - 1000 };
  const earned = { ...bare, logs: [...bare.logs, first] };
  assert.equal(isEarned(earned, a.id), true, "anyone in the room earns it for everyone");
  assert.equal(pointsOf(earned, a.id), pointsOf(earned, b.id), "the room grows one coral together");
  assert.equal(feed(earned, 1)[0].log.id, "earn");
  assert.equal(feed(earned, 1)[0].first, true, "the reef screen says it was earned");
  const again = { ...earned, logs: [...earned.logs, { ...first, id: "grow", stayId: a.id, resolvedAt: now - 500, at: now - 500 }] };
  assert.equal(feed(again, 1)[0].first, false, "after that, it grew");
  assert.equal(pointsOf(again, b.id), 2 * refill.growth);
  // participation counts rooms, not guests
  assert.ok(participation(again, now) >= participation(bare, now));
  assert.ok(impact(again, now).earned >= 1);
});

test("one question at check-in and checkout shows how perception moves", () => {
  const s = seed(TWO_PM_GRENADA);
  const p = perception(s);
  assert.ok(p.before > 2 && p.before < 3.2, `before ${p.before}`);
  assert.ok(p.after > 3.4 && p.after < 4.2, `after ${p.after}`);
  const answered = { ...s, stays: s.stays.map((st, i) => (i === 0 ? { ...st, feel: { before: 2, after: 5 } } : st)) };
  assert.ok(perception(answered).after > p.after, "a new answer counts");
  assert.ok(Math.abs(impact(s, TWO_PM_GRENADA).feel.after - p.after) < 1e-9);
});

test("nothing is photographed or approved: every good thing has a way to count itself", () => {
  for (const a of ACTIONS) {
    assert.ok(["scan", "card", "system"].includes(a.proof), `${a.id} is ${a.proof}`);
    if (a.proof === "system") assert.ok(a.via && SYSTEMS[a.via], `${a.id} names its system`);
    if (a.proof === "card") assert.ok(HOST_CARDS.some((c) => c.action === a.id), `${a.id} has a host card`);
  }
});

test("a till charge to the villa counts the lionfish straight away, once a day", () => {
  const me = startStay();
  const before = pointsOf(getSnapshot().state, me.id);
  const lunch = studioTill("lionfish")!;
  assert.equal(lunch.status, "grown");
  assert.equal(lunch.hostId, undefined, "a till isn't a person");
  assert.equal(pointsOf(getSnapshot().state, me.id), before + ACTION_BY_ID.lionfish.growth);
  assert.equal(studioTill("lionfish"), null, "a second plate the same day doesn't count again");
  assert.equal(systemReport(me.id, "refill"), null, "a till can't report a refill");
  const feed = systemsToday(getSnapshot().state, resortNow());
  assert.equal(feed[0].log.id, lunch.id, "newest first");
  assert.equal(feed[0].source, "Restaurant till · Eat With Six Senses");
});

test("scanning a water station grows the coral straight away, once a day", () => {
  const me = startStay();
  const before = pointsOf(getSnapshot().state, me.id);
  assert.deepEqual(scanStation("NOPE"), { ok: false, why: "unknown" });
  const first = scanStation(" pool ");
  assert.ok(first.ok);
  assert.equal(first.ok && first.log.status, "grown");
  assert.equal(first.ok && first.log.station, "POOL");
  assert.equal(pointsOf(getSnapshot().state, me.id), before + 1);
  assert.deepEqual(scanStation("SPA"), { ok: false, why: "done" });
});

test("towels kept wait for housekeeping's round, which counts them with no one approving", () => {
  const me = startStay();
  const before = pointsOf(getSnapshot().state, me.id);
  assert.equal(askFor("refill"), null, "a refill is scanned, not asked for");
  const keep = askFor("towels")!;
  assert.equal(keep.status, "going");
  assert.equal(askFor("towels")!.id, keep.id, "asking twice is the same request");
  // timed from the request itself: a clock read after it can be a millisecond on
  const now = keep.at;
  assert.deepEqual(dueRounds(getSnapshot().state, now + ROUND_MS - 1), []);
  assert.deepEqual(dueRounds(getSnapshot().state, now + ROUND_MS), [keep.id]);
  later(ROUND_MS + 500);
  assert.equal(runRounds(), 1);
  const done = getSnapshot().state.logs.find((l) => l.id === keep.id)!;
  assert.equal(done.status, "grown");
  assert.equal(done.hostId, "h-rooms", "the room attendant is credited");
  assert.equal(pointsOf(getSnapshot().state, me.id), before + 1);
  assert.ok(getSnapshot().state.hosts.some((h) => h.id === "h-rooms" && /Housekeeping/.test(h.post)));
  assert.equal(systemReport(me.id, "towels"), null, "counted once a day");
});

test("with the round switched off, a request waits, and can be taken back until it counts", () => {
  setSettings({ autoSystems: false });
  later(86_400_000);
  const me = startStay();
  const keep = askFor("towels")!;
  later(60_000);
  assert.equal(runRounds(), 0);
  cancel(keep.id);
  assert.ok(!getSnapshot().state.logs.some((l) => l.id === keep.id));
  const again = askFor("towels")!;
  const counted = systemReport(me.id, "towels")!;
  assert.equal(counted.id, again.id, "the round confirms the waiting request");
  assert.equal(counted.status, "grown");
  cancel(again.id);
  assert.ok(getSnapshot().state.logs.some((l) => l.id === again.id), "counted things can't be taken back");
  setSettings({ autoSystems: true });
});

test("Today shows three things for the guest's pace; once-a-stay outings aren't offered again", () => {
  const dive = scanCode("NURSERY");
  assert.ok(dive.ok && dive.log.hostId === "h-shem" && dive.log.growth === ACTION_BY_ID.nursery.growth);
  const { state, me } = getSnapshot();
  const stay = state.stays.find((s) => s.id === me)!;
  const now = resortNow(state);
  const { today, more } = todayFor(state, stay, now);
  assert.equal(today.length, 3);
  assert.ok(more.length > 0);
  const tomorrow = todayFor(state, stay, now + 86_400_000);
  const all = [...tomorrow.today, ...tomorrow.more].map((x) => x.action.id);
  assert.ok(!all.includes("nursery"), "the nursery snorkel was done");
  assert.ok(all.includes("refill"), "habits come back each day");
  assert.ok(!all.includes("turtles") || isNestingSeason(now) || state.settings.nesting);
  const easy = todayFor(state, { ...stay, pace: "easy" }, now + 86_400_000);
  assert.ok(easy.today.every((x) => !x.action.session), "an easy pace starts with habits");
});

test("scanning a host's card counts the outing there, credits the host, once", () => {
  const me = startStay();
  const before = pointsOf(getSnapshot().state, me.id);
  const wrong = scanCode("EARTHLAB", "sculptures");
  assert.deepEqual(wrong, { ok: false, why: "wrong-card", code: "EARTHLAB" });
  const boat = scanCode("molinere", "sculptures");
  assert.ok(boat.ok);
  assert.equal(boat.ok && boat.card, true);
  assert.equal(boat.ok && boat.log.status, "grown");
  assert.equal(boat.ok && boat.log.hostId, "h-shem");
  assert.equal(pointsOf(getSnapshot().state, me.id), before + ACTION_BY_ID.sculptures.growth);
  assert.deepEqual(scanCode("MOLINERE"), { ok: false, why: "done" });
  // a card scanned from the camera app (/s/MANGROVES) works without saying which outing
  const trees = scanCode("MANGROVES");
  assert.ok(trees.ok && trees.log.hostId === "h-kerry" && trees.log.actionId === "mangroves");
  // a station still means a refill, once a day
  assert.ok(scanCode("BEACH").ok);
  assert.deepEqual(scanCode("POOL"), { ok: false, why: "done" });
  for (const c of HOST_CARDS) assert.ok(ACTION_BY_ID[c.action]?.proof === "card", c.code);
  const boatId = boat.ok ? boat.log.id : "";
  assert.equal(systemsToday(getSnapshot().state, resortNow()).find((x) => x.log.id === boatId)?.source, "Host card · MOLINERE");
});

test("the demo can bring the next sea life back", () => {
  const before = seaLife(getSnapshot().state, resortNow());
  nextSeaLife();
  const after = seaLife(getSnapshot().state, resortNow());
  assert.equal(after.reached, Math.min(5, before.reached + 1));
  assert.ok(weekTotal(getSnapshot().state, resortNow()) >= UNLOCKS[after.reached - 1].at);
});

test("photos are shrunk to 480 px and kept within limits", () => {
  assert.deepEqual(fitWithin(4032, 3024), { w: 480, h: 360 });
  assert.deepEqual(fitWithin(1080, 1920), { w: 270, h: 480 });
  assert.deepEqual(fitWithin(300, 200), { w: 300, h: 200 });
  clearPhotos();
  const jpeg = "data:image/jpeg;base64," + "A".repeat(2_000);
  assert.equal(keepPhoto("x", "not a photo"), false);
  assert.equal(keepPhoto("x", "data:image/jpeg;base64," + "A".repeat(MAX_BYTES)), false);
  for (let i = 0; i < MAX_PHOTOS + 5; i++) assert.equal(keepPhoto(`p${i}`, jpeg), true);
  assert.equal(photoCount(), MAX_PHOTOS);
  assert.equal(photoSrc("p0"), null, "the oldest made room");
  assert.equal(photoSrc(`p${MAX_PHOTOS + 4}`), jpeg);
  clearPhotos();
  assert.equal(photoCount(), 0);
});

test("the resort clock: Grenada nights, nesting season, session times", () => {
  assert.equal(nightAmount(Date.UTC(2026, 11, 3, 16, 0)), 0, "noon");
  assert.equal(nightAmount(Date.UTC(2026, 11, 4, 2, 0)), 1, "10 pm");
  assert.ok(nightAmount(Date.UTC(2026, 11, 3, 22, 15)) > 0 && nightAmount(Date.UTC(2026, 11, 3, 22, 15)) < 1, "sunset");
  assert.equal(isNestingSeason(Date.UTC(2026, 3, 20, 16)), true);
  assert.equal(isNestingSeason(Date.UTC(2026, 11, 3, 16)), false);
  assert.equal(sessionLabel("9:00"), "9 am");
  assert.equal(sessionLabel("16:30"), "4:30 pm");
});
