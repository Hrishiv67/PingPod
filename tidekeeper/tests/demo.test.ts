import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getSnapshot,
  logAction,
  participation,
  resolveLog,
  resortNow,
  seed,
  startStay,
  stayLogs,
  suggestionsFor,
  undoLog,
} from "../src/lib/demo.ts";

// Node has no localStorage here; the store keeps state in memory, as in a private tab.

test("the seed is a believable week with a Tide Host queue", () => {
  const s = seed(Date.UTC(2026, 11, 3, 20, 0));
  assert.ok(s.stays.length >= 30);
  assert.ok(s.logs.some((l) => l.status === "waiting"), "something to confirm on camera");
  assert.ok(s.logs.every((l) => l.at <= s.seededAt));
  assert.ok(s.stays.every((st) => !/john|jane|doe|acme|lorem/i.test(`${st.first} ${st.last}`)));
});

test("a guest starts a stay in one tap, with a companion in their party", () => {
  const me = startStay();
  const { state } = getSnapshot();
  assert.equal(me.first, "Avery");
  const party = state.stays.filter((s) => s.podId === me.podId);
  assert.equal(party.length, 2);
  assert.equal(startStay().id, me.id, "starting again returns the same stay");
});

test("habits count straight away, once a day", () => {
  const first = logAction("refill");
  assert.ok(first);
  assert.equal(first.status, "counted");
  const again = logAction("refill");
  assert.equal(again?.id, first.id);
});

test("hands-on sessions wait for a Tide Host, and can be undone", () => {
  const l = logAction("earth-lab");
  assert.equal(l?.status, "waiting");
  undoLog(l!.id);
  assert.equal(stayLogs(getSnapshot().state, l!.stayId).some((x) => x.id === l!.id), false);
  const again = logAction("shell-bagging");
  assert.equal(again?.status, "waiting");
  resolveLog(again!.id, true, "h-wes", 2);
  const done = getSnapshot().state.logs.find((x) => x.id === again!.id);
  assert.equal(done?.status, "counted");
  assert.equal(done?.bushels, 2);
  assert.equal(done?.hostId, "h-wes");
});

test("Today shows at most three things", () => {
  const { state, me } = getSnapshot();
  const stay = state.stays.find((s) => s.id === me)!;
  const { today, more } = suggestionsFor(state, stay, resortNow(state));
  assert.ok(today.length <= 3 && today.length > 0);
  assert.ok(more.length > 0);
});

test("participation is a share between 0 and 1", () => {
  const { state } = getSnapshot();
  const p = participation(state, resortNow(state));
  assert.ok(p > 0 && p <= 1);
});
