import { test } from "node:test";
import assert from "node:assert/strict";
import { applyRow, diffState, fromRows, liveSync, rowKey, toRows } from "../src/lib/sync.ts";
import { keepMine, seed, type State } from "../src/lib/store.ts";
import { dHash, hamming, judge, meanLuma, sharpness } from "../src/lib/photos.ts";

const base = () => seed(Date.UTC(2026, 11, 7, 14));

test("sync is off without the Supabase variables", () => {
  assert.equal(liveSync, false);
});

test("a state survives being split into rows and put back", () => {
  const s = base();
  const rows = toRows(s);
  assert.equal(rows.filter((r) => r.kind === "meta").length, 1);
  assert.equal(rows.length, 1 + s.stays.length + s.parties.length + s.hosts.length + s.logs.length);
  const back = fromRows([...rows].reverse())!;
  // the same content, and the same order whichever order the rows come back in
  assert.deepEqual(back, fromRows(rows));
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id).sort();
  assert.deepEqual(ids(back.stays), ids(s.stays));
  assert.deepEqual(ids(back.parties), ids(s.parties));
  assert.deepEqual(ids(back.hosts), ids(s.hosts));
  assert.deepEqual(ids(back.logs), ids(s.logs));
  assert.ok(back.logs.every((l, i) => i === 0 || back.logs[i - 1].at <= l.at));
  assert.deepEqual({ ...back, stays: [], parties: [], hosts: [], logs: [] }, { ...s, stays: [], parties: [], hosts: [], logs: [] });
  assert.equal(back.hosts[0].id, "h-kerry", "the reef team's default host comes first");
  assert.equal(fromRows(rows.filter((r) => r.kind !== "meta")), null);
});

test("only changed rows are sent, and removed rows are deleted", () => {
  const s = base();
  const known = new Map<string, string>();
  const first = diffState(known, s);
  assert.equal(first.upserts.length, toRows(s).length);
  assert.equal(first.deletes.length, 0);

  // nothing changed (a fresh copy, as after reading it back from storage)
  const again = diffState(known, JSON.parse(JSON.stringify(s)) as State);
  assert.equal(again.upserts.length + again.deletes.length, 0);

  // one log approved, one removed
  const [a, b] = s.logs;
  const next: State = { ...s, logs: s.logs.filter((l) => l.id !== b.id).map((l) => (l.id === a.id ? { ...l, reason: "Too dark" } : l)) };
  const d = diffState(known, next);
  assert.deepEqual(d.upserts.map((r) => rowKey(r.kind, r.id)), [rowKey("log", a.id)]);
  assert.deepEqual(d.deletes, [{ kind: "log", id: b.id }]);
});

test("another screen's rows are applied in place, in time order", () => {
  const s = base();
  const log = { ...s.logs[0], id: "new-log", at: s.logs[0].at - 1 };
  const added = applyRow(s, "log", log.id, log);
  assert.equal(added.logs[0].id, "new-log");
  assert.equal(added.logs.length, s.logs.length + 1);

  const changed = applyRow(added, "log", log.id, { ...log, status: "grown" });
  assert.equal(changed.logs[0].status, "grown");
  assert.equal(changed.logs.length, added.logs.length);

  const gone = applyRow(changed, "log", log.id, null);
  assert.equal(gone.logs.length, s.logs.length);
  assert.equal(applyRow(gone, "log", "never-there", null), gone);

  const meta = applyRow(s, "meta", "resort", { ...toRows(s)[0].body as object, settings: { ...s.settings, boost: 9 } });
  assert.equal(meta.settings.boost, 9);
  assert.equal(meta.logs, s.logs);
});

test("a phone joining the shared reef keeps its own guest, on a free tag", () => {
  const remote = base();
  const local = base();
  const party = { id: "p-me", name: "Mine" };
  const mine = { ...remote.stays.find((st) => st.live)!, id: "s-me", partyId: party.id };
  const log = { ...local.logs[0], id: "l-me", stayId: mine.id };
  const withMe: State = { ...local, parties: [...local.parties, party], stays: [...local.stays, mine], logs: [...local.logs, log] };

  const merged = keepMine(remote, withMe, mine.id);
  const kept = merged.stays.find((st) => st.id === "s-me");
  assert.ok(kept);
  assert.ok(merged.parties.some((p) => p.id === "p-me"));
  assert.ok(merged.logs.some((l) => l.id === "l-me"));
  // rooms keep one tag each, and no two rooms share one
  const tagOf = new Map(merged.stays.map((st) => [st.partyId, st.tag]));
  assert.equal(new Set(tagOf.values()).size, tagOf.size, "tags stay unique per room");
  assert.ok(merged.stays.filter((st) => st.partyId === "p-me").every((st) => st.tag === kept.tag));

  // already shared: only logs made in the meantime are added
  const later = { ...log, id: "l-later", at: log.at + 1 };
  const again = keepMine(merged, { ...merged, logs: [...merged.logs, later] }, mine.id);
  assert.equal(again.logs.length, merged.logs.length + 1);
  assert.equal(keepMine(merged, merged, mine.id), merged);
  assert.equal(keepMine(remote, local, null), remote);
});

// ------------------------------------------------------------------ photo checks

const W = 64;
const H = 48;
const image = (f: (x: number, y: number) => number) => {
  const g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = f(x, y);
  return g;
};
// a bottle on a counter: hard edges and some texture
const scene = (shift = 0) => image((x, y) => (Math.abs(x - 30 - shift) < 7 && y > 8 ? 200 : 90) + ((x * 7 + y * 13) % 23));

test("the phone turns down dark, blurry and repeated photos", () => {
  const good = scene();
  assert.ok(meanLuma(good) > 60);
  assert.ok(sharpness(good, W, H) > 50);
  assert.equal(judge(good, W, H, []).ok, true);

  const dark = image((x, y) => scene()[y * W + x] * 0.15);
  const d = judge(dark, W, H, []);
  assert.equal(d.ok, false);
  assert.match(d.ok ? "" : d.reason, /dark/);

  const flat = image(() => 128);
  const f = judge(flat, W, H, []);
  assert.equal(f.ok, false);
  assert.match(f.ok ? "" : f.reason, /blurry/);

  const hash = judge(good, W, H, []).hash;
  assert.equal(hash.length, 16);
  const brighter = image((x, y) => Math.min(255, good[y * W + x] * 1.1));
  const again = judge(brighter, W, H, [hash]);
  assert.equal(again.ok, false, "a brightened copy is still the same photo");
  assert.match(again.ok ? "" : again.reason, /sent before/);

  const other = image((x, y) => (Math.abs(y - 24) < 6 ? 210 : 70) + ((x * 3 + y * 17) % 19));
  assert.ok(hamming(dHash(other, W, H), hash) > 6);
  assert.equal(judge(other, W, H, [hash]).ok, true);
});
