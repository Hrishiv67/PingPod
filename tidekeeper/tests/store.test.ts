import { test } from "node:test";
import assert from "node:assert/strict";
import { ACTION_BY_ID, HOST_CARDS, coralGrowth, stageOf, suggestNames, unlocksFor, UNLOCKS } from "../src/lib/actions.ts";
import { isNestingSeason, nightAmount, sessionLabel } from "../src/lib/clock.ts";
import { clearPhotos, fitWithin, keepPhoto, MAX_BYTES, MAX_PHOTOS, photoCount, photoSrc } from "../src/lib/photos.ts";
import {
  approve,
  participation,
  askRetake,
  cancel,
  dueForAutoApprove,
  getSnapshot,
  imGoing,
  nextSeaLife,
  pointsOf,
  queue,
  resortNow,
  runAutoApprove,
  scanCode,
  scanStation,
  reefNow,
  seaLife,
  seed,
  sendProof,
  setSettings,
  startStay,
  todayFor,
  updateMyStay,
  weekTotal,
} from "../src/lib/store.ts";

// Node has no localStorage here; the store and photos live in memory, as in a private tab.
const TWO_PM_GRENADA = Date.UTC(2026, 11, 3, 18, 0);
const later = (ms: number) => setSettings({ clockOffsetMs: getSnapshot().state.settings.clockOffsetMs + ms });

test("the seed is a believable week with a queue for the reef team", () => {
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
  assert.equal(new Set(s.stays.map((st) => st.tag)).size, s.stays.length, "tags are unique");
  assert.ok(s.logs.every((l) => l.at <= s.seededAt));
  const q = queue(s);
  assert.ok(q.photos.length >= 3, "photos to check on camera");
  assert.ok(q.sessions.length >= 2, "sessions to confirm on camera");
  assert.ok(q.photos.every((l) => l.photoId?.startsWith("sample:")));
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
  assert.equal(getSnapshot().state.stays.filter((s) => s.partyId === me.partyId).length, 2);
  assert.equal(startStay().id, me.id, "starting again returns the same stay");
});

test("a photo proof is checked, then the coral grows (auto-approve after 5 s)", () => {
  const me = startStay();
  const before = pointsOf(getSnapshot().state, me.id);
  assert.equal(sendProof("refill", "p-0"), null, "refills are scanned, not photographed");
  const log = sendProof("plate", "p-1")!;
  assert.equal(log.status, "sent");
  assert.equal(sendProof("plate", "p-2")?.id, log.id, "one plate a day");
  assert.deepEqual(dueForAutoApprove(getSnapshot().state, resortNow() + 4_000), []);
  assert.deepEqual(dueForAutoApprove(getSnapshot().state, resortNow() + 5_000), [log.id]);
  later(5_500);
  assert.equal(runAutoApprove(), 1);
  const done = getSnapshot().state.logs.find((l) => l.id === log.id)!;
  assert.equal(done.status, "grown");
  assert.equal(pointsOf(getSnapshot().state, me.id), before + 1);
});

test("with auto-approve off, the photo waits for the reef team, who can ask for a retake", () => {
  setSettings({ autoApprove: false });
  const me = startStay();
  const log = sendProof("market", "p-3")!;
  later(60_000);
  assert.equal(runAutoApprove(), 0);
  assert.ok(queue(getSnapshot().state).photos.some((l) => l.id === log.id));
  askRetake(log.id, "h-kerry", "Too dark");
  let now = getSnapshot().state.logs.find((l) => l.id === log.id)!;
  assert.equal(now.status, "retake");
  assert.equal(now.reason, "Too dark");
  const again = sendProof("market", "p-4")!;
  assert.equal(again.id, log.id, "a retake updates the same proof");
  assert.equal(again.status, "sent");
  assert.equal(again.reason, undefined);
  approve(log.id, "h-kerry");
  now = getSnapshot().state.logs.find((l) => l.id === log.id)!;
  assert.equal(now.status, "grown");
  assert.equal(now.photoId, "p-4");
  assert.ok(pointsOf(getSnapshot().state, me.id) >= 2);
  setSettings({ autoApprove: true });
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

test("towels wait for housekeeping like an outing waits for its host", () => {
  const me = startStay();
  const keep = imGoing("towels")!;
  assert.equal(keep.status, "going");
  assert.ok(queue(getSnapshot().state).sessions.some((l) => l.id === keep.id));
  approve(keep.id, "h-rooms");
  assert.ok(pointsOf(getSnapshot().state, me.id) >= 1);
  assert.ok(getSnapshot().state.hosts.some((h) => h.id === "h-rooms" && /Housekeeping/.test(h.post)));
});

test("experiences wait for a Reef Host, grow twice as much, and can be called off", () => {
  const me = startStay();
  const before = pointsOf(getSnapshot().state, me.id);
  const go = imGoing("earth-lab")!;
  assert.equal(go.status, "going");
  cancel(go.id);
  assert.ok(!getSnapshot().state.logs.some((l) => l.id === go.id));
  const dive = imGoing("nursery")!;
  approve(dive.id, "h-shem");
  assert.equal(pointsOf(getSnapshot().state, me.id), before + ACTION_BY_ID.nursery.growth);
  cancel(dive.id);
  assert.ok(getSnapshot().state.logs.some((l) => l.id === dive.id), "grown proofs can't be taken back");
});

test("Today shows three things for the guest's pace; once-a-stay outings aren't offered again", () => {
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
  // a station still means a refill (already done today in this run)
  assert.deepEqual(scanCode("BEACH"), { ok: false, why: "done" });
  for (const c of HOST_CARDS) assert.ok(ACTION_BY_ID[c.action]?.proof === "host", c.code);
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
  assert.equal(photoSrc("sample:refill"), "/proofs/refill.jpg");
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
