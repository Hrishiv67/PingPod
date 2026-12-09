// The demo resort: every guest, coral and proof in localStorage, shared live between tabs.
// Open the guest app in one tab and /lobby or /staff in another: an action on the phone
// lands on the other screens through the `storage` event. A live build swaps this file
// for a database with the same function names.

import { keyed } from "./mode.ts";
import { liveSync, pushState, startSync } from "./sync.ts";
import { ACTION_BY_ID, ACTIONS, cardByCode, checkerOf, CORAL_NAMES, fitsPace, stationByCode, STATIONS, unlocksFor, UNLOCKS, weekShare, YEAR_GOAL, type Action, type Pace } from "./actions.ts";
import { atHour, dayKey, isNestingSeason, nightAmount, resortClock, sessionHour, sessionLabel } from "./clock.ts";
import { clearPhotos, deletePhoto } from "./photos.ts";

export interface Stay {
  id: string;
  /** the coral's tag number, No. 0417 */
  tag: number;
  first: string;
  last: string;
  room: string;
  partyId: string;
  pace: Pace;
  arrived: number;
  departs: number;
  checkedOut: number | null;
  coralName: string | null;
  coralSeed: number;
  /** the colour the guest picked for their coral (an index into the guest app's palette; 0 is natural) */
  coralColor: number;
  /** a real person using this demo (their own proofs approve themselves when auto-approve is on) */
  live?: boolean;
}

export interface Party {
  id: string;
  name: string;
}

export interface Host {
  id: string;
  name: string;
  post: string;
}

/**
 * sent: a photo the reef team is checking · grown: approved, the coral grew ·
 * retake: the photo needs another go · going: an experience, waiting for its host ·
 * not-today: the host couldn't confirm it
 */
export type LogStatus = "sent" | "grown" | "retake" | "going" | "not-today";

export interface Log {
  id: string;
  stayId: string;
  actionId: string;
  at: number;
  status: LogStatus;
  growth: number;
  photoId?: string;
  hostId?: string;
  resolvedAt?: number;
  reason?: string;
  /** scans: the water station's code */
  station?: string;
  /** photos: the phone's fingerprint of the picture, so the same photo can't be sent twice */
  hash?: string;
}

export interface Settings {
  clockOffsetMs: number;
  /** guests' own photos are approved after a few seconds, so one person can see growth */
  autoApprove: boolean;
  /** other guests act while the lobby is open */
  simulate: boolean;
  /** show nesting-season habits whatever the month */
  nesting: boolean;
  /** extra verified actions, from the demo's "next sea life" button */
  boost: number;
}

export interface State {
  v: 2;
  seededAt: number;
  stays: Stay[];
  parties: Party[];
  hosts: Host[];
  logs: Log[];
  settings: Settings;
  /** guests who already left this week and season, as plain counts */
  season: { weekBase: number; planted: number; refills: number; towels: number };
  returns: { coralVisits: number; returnStays: number };
}

const KEY = keyed("tidekeeper-demo-v3");
const ME_KEY = keyed("tidekeeper-me-v3");
const DAY = 86_400_000;
const HOUR = 3_600_000;
const MIN = 60_000;
export const AUTO_APPROVE_MS = { photo: 5_000, host: 8_000 };

// ------------------------------------------------------------------ seed

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const PARTIES: { name: string; guests: [string, string][]; pace: Pace }[] = [
  { name: "The Okafor family", guests: [["Amara", "Okafor"], ["Chidi", "Okafor"], ["Ada", "Okafor"]], pace: "all" },
  { name: "Ruiz and Chen", guests: [["Daniel", "Ruiz"], ["Mei", "Chen"]], pace: "some" },
  { name: "The Raman party", guests: [["Priya", "Raman"], ["Arjun", "Raman"], ["Leela", "Raman"], ["Dev", "Raman"]], pace: "some" },
  { name: "Brooks and Weiss", guests: [["Caleb", "Brooks"], ["Hannah", "Weiss"]], pace: "easy" },
  { name: "The Bell family", guests: [["Marcus", "Bell"], ["Tasha", "Bell"], ["Miles", "Bell"]], pace: "easy" },
  { name: "Alvarez and Park", guests: [["Sofia", "Alvarez"], ["Ethan", "Park"]], pace: "all" },
  { name: "Nadia Haddad", guests: [["Nadia", "Haddad"]], pace: "some" },
  { name: "The Whitfield party", guests: [["Grace", "Whitfield"], ["Henry", "Whitfield"], ["June", "Whitfield"]], pace: "easy" },
  { name: "Laurent and Moreau", guests: [["Theo", "Laurent"], ["Lucas", "Moreau"]], pace: "some" },
  { name: "The Jackson family", guests: [["Imani", "Jackson"], ["Andre", "Jackson"], ["Kofi", "Jackson"]], pace: "all" },
  { name: "Rahman and Gallagher", guests: [["Aisha", "Rahman"], ["Owen", "Gallagher"]], pace: "easy" },
  { name: "Lena Novak", guests: [["Lena", "Novak"]], pace: "all" },
  { name: "The Simmons party", guests: [["Ruth", "Simmons"], ["Carl", "Simmons"]], pace: "easy" },
  { name: "Watanabe and Bianchi", guests: [["Kenji", "Watanabe"], ["Clara", "Bianchi"]], pace: "some" },
  { name: "The Osei family", guests: [["Samuel", "Osei"], ["Efua", "Osei"], ["Kwame", "Osei"]], pace: "some" },
  { name: "Harper and Fitzgerald", guests: [["Miles", "Harper"], ["Zoe", "Fitzgerald"]], pace: "easy" },
];

const ROOMS = ["Ocean Suite", "Garden Villa", "Beach Villa", "Hillside Villa"];

const HOSTS: Host[] = [
  { id: "h-kerry", name: "Kerry-Ann Joseph", post: "Reef Host, marine team" },
  { id: "h-shem", name: "Shem Charles", post: "Reef Host, snorkel guide" },
  { id: "h-nadine", name: "Nadine Francis", post: "Earth Lab host" },
  { id: "h-rooms", name: "Marcia Pierre", post: "Housekeeping, Ocean Suites" },
];

/** The other guests' corals. Mango is kept free for the demo guest (the video names theirs Mango). */
const SEED_NAMES = CORAL_NAMES.filter((n) => n !== "Mango");

export const DEMO_GUEST = { first: "Avery", last: "Collins", tag: 417, companion: "Jordan", companionCoral: "Sorrel" };

/** A guest who stayed in July, so /coral/0212 shows a coral that's already on the reef. */
export const PAST_GUEST = { first: "Marisol", last: "Reyes", tag: 212, coral: "Marley", monthsAgo: 5 };

/**
 * Where the seeded week stands: tang, parrotfish and the hawksbill are back, and the
 * eagle ray is a few good things away (the staff Demo tab can set it to exactly three).
 */
const SEEDED_WEEK = UNLOCKS[3].at - 8;

/** A believable week at the resort, generated the same way every time. */
export function seed(now: number): State {
  const r = rng(20261211);
  const stays: Stay[] = [];
  const parties: Party[] = [];
  const logs: Log[] = [];
  const nesting = isNestingSeason(now);
  let tag = 380;
  let n = 0;

  for (const p of PARTIES) {
    const party: Party = { id: uid(), name: p.name };
    parties.push(party);
    const arrivedDaysAgo = 1 + Math.floor(r() * 4);
    const arrived = now - arrivedDaysAgo * DAY - Math.floor(r() * 6) * HOUR;
    const departs = now + (1 + Math.floor(r() * 4)) * DAY;
    const room = `${ROOMS[Math.floor(r() * ROOMS.length)]} ${1 + Math.floor(r() * 24)}`;
    for (const [first, last] of p.guests) {
      tag += 1 + Math.floor(r() * 2);
      // keep No. 0417 and 0418 for the demo guest and their companion
      if (tag === DEMO_GUEST.tag || tag === DEMO_GUEST.tag + 1) tag = DEMO_GUEST.tag + 2;
      // about one guest in four hasn't scanned the card yet: no coral, nothing done
      const joined = n++ % 4 !== 3;
      const stay: Stay = {
        id: uid(), tag, first, last, room, partyId: party.id, pace: p.pace, arrived, departs, checkedOut: null,
        coralName: joined ? SEED_NAMES[(n * 7) % SEED_NAMES.length] : null, coralSeed: tag * 37, coralColor: Math.floor(r() * 7),
      };
      stays.push(stay);
      if (!joined) continue;
      const options = ACTIONS.filter((a) => fitsPace(a, p.pace) && (!a.nesting || nesting));
      const doneOnce = new Set<string>();
      for (let d = arrivedDaysAgo; d >= 0; d--) {
        const perDay = Math.floor(r() * (p.pace === "easy" ? 2.6 : p.pace === "some" ? 3.2 : 4));
        const used = new Set<string>();
        for (let i = 0; i < perDay; i++) {
          const a = options[Math.floor(r() * options.length)];
          if (used.has(a.id) || doneOnce.has(a.id)) continue;
          const atHourOf = a.session ? sessionHour(a.session) : a.best[0] + r() * (a.best[1] - a.best[0]);
          const at = atHour(now - d * DAY, atHourOf);
          if (at < arrived) continue;
          used.add(a.id);
          if (a.once) doneOnce.add(a.id);
          const today = d === 0;
          let status: LogStatus = "grown";
          if (today && at > now) status = a.proof === "host" ? "going" : "grown";
          else if (today && a.proof === "photo" && r() < 0.25) status = "sent";
          if (status === "grown" && at > now) continue;
          logs.push({
            id: uid(), stayId: stay.id, actionId: a.id, at: Math.min(at, now - 5 * MIN), status, growth: a.growth,
            photoId: a.proof === "photo" ? `sample:${a.id}` : undefined,
            hostId: status === "grown" && a.proof !== "scan" ? checkerOf(a.id, Math.floor(r() * 2)) : undefined,
            station: status === "grown" && a.proof === "scan" ? STATIONS[Math.floor(r() * STATIONS.length)].code : undefined,
            resolvedAt: status === "grown" ? Math.min(at + (a.proof === "photo" ? 20 : 90) * MIN, now - MIN) : undefined,
          });
        }
      }
    }
  }

  // A guest from earlier in the year: their coral has been planted on the reef since.
  {
    const left = now - PAST_GUEST.monthsAgo * 30.44 * DAY;
    const party: Party = { id: uid(), name: `${PAST_GUEST.first} ${PAST_GUEST.last}` };
    parties.push(party);
    const past: Stay = {
      id: uid(), tag: PAST_GUEST.tag, first: PAST_GUEST.first, last: PAST_GUEST.last, room: "Ocean Suite 4", partyId: party.id, pace: "all",
      arrived: left - 5 * DAY, departs: left, checkedOut: left, coralName: PAST_GUEST.coral, coralSeed: PAST_GUEST.tag * 37, coralColor: 1,
    };
    stays.push(past);
    ["nursery", "refill", "beach-clean", "towels", "sculptures", "refill", "mangroves", "plate"].forEach((id, i) => {
      const a = ACTION_BY_ID[id];
      const at = left - (4.5 - i * 0.55) * DAY;
      logs.push({ id: uid(), stayId: past.id, actionId: id, at, status: "grown", growth: a.growth, hostId: a.proof === "scan" ? undefined : checkerOf(id, i), resolvedAt: at + 30 * MIN });
    });
  }

  // Something in the reef team's queue on camera: three photos to check, two sessions to confirm.
  const guests = stays.filter((s) => s.pace !== "easy" && s.coralName);
  const want = [
    { a: "market", s: 0, ago: 6 }, { a: "plate", s: 3, ago: 14 }, { a: "sunscreen", s: 5, ago: 23 },
    { a: "nursery", s: 1, ago: 31 }, { a: "earth-lab", s: 6, ago: 40 },
  ];
  for (const w of want) {
    const a = ACTION_BY_ID[w.a];
    // the first guest from w.s on who hasn't done it (once-a-stay outings: ever; the rest: today)
    const stay = guests
      .slice(w.s)
      .concat(guests.slice(0, w.s))
      .find((st) => !logs.some((l) => l.stayId === st.id && l.actionId === a.id && (a.once || dayKey(l.at) === dayKey(now))));
    if (!stay) continue;
    if (a.proof === "scan") continue;
    const pending = a.proof === "photo" ? "sent" : "going";
    logs.push({ id: uid(), stayId: stay.id, actionId: a.id, at: now - w.ago * MIN, status: pending, growth: a.growth, photoId: a.proof === "photo" ? `sample:${a.id}` : undefined });
  }

  logs.sort((a, b) => a.at - b.at);
  const verified = logs.filter((l) => l.status === "grown" && (l.resolvedAt ?? l.at) > now - 7 * DAY).length;
  return {
    v: 2,
    seededAt: now,
    stays,
    parties,
    hosts: HOSTS,
    logs,
    settings: { clockOffsetMs: 0, autoApprove: true, simulate: true, nesting: false, boost: 0 },
    season: { weekBase: Math.max(0, SEEDED_WEEK - verified), planted: 186, refills: 2_940, towels: 1_210 },
    returns: { coralVisits: 412, returnStays: 23 },
  };
}

// ------------------------------------------------------------------ store

type Listener = () => void;
const listeners = new Set<Listener>();
let state: State = load();
let me: string | null = readMe();

function valid(x: unknown): x is State {
  const s = x as State;
  return !!s && s.v === 2 && Array.isArray(s.stays) && Array.isArray(s.logs);
}

function load(): State {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (valid(parsed)) return parsed;
    }
  } catch {
    // corrupted or blocked storage: start fresh
  }
  const s = seed(Date.now());
  persist(s);
  return s;
}

function readMe(): string | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(ME_KEY) : null;
  } catch {
    return null;
  }
}

function persist(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // private mode: the demo still works in this tab
  }
}

/** whether this screen has the shared reef yet (always, without live sync) */
let loaded = !liveSync;
let snapshot = { state, me, loaded };
function emit() {
  snapshot = { state, me, loaded };
  listeners.forEach((l) => l());
}

function commit(next: State) {
  state = next;
  persist(state);
  emit();
  pushState(state);
}

/**
 * The shared reef loaded for the first time on this screen: take it, keeping this
 * screen's own guest (and their party and logs) if the shared copy doesn't have them yet,
 * on free tag numbers.
 */
export function keepMine(remote: State, local: State, mineId: string | null = me): State {
  const mine = mineId ? local.stays.find((st) => st.id === mineId) : undefined;
  if (!mine) return remote;
  if (remote.stays.some((st) => st.id === mine.id)) {
    // already shared: just add anything this phone did while it was offline or loading
    const party = new Set(remote.stays.filter((st) => st.partyId === mine.partyId).map((st) => st.id));
    const extra = local.logs.filter((l) => party.has(l.stayId) && !remote.logs.some((r) => r.id === l.id));
    return extra.length ? { ...remote, logs: [...remote.logs, ...extra].sort((a, b) => a.at - b.at) } : remote;
  }
  const used = new Set(remote.stays.map((st) => st.tag));
  const ours = local.stays.filter((st) => st.partyId === mine.partyId && !remote.stays.some((r) => r.id === st.id));
  let tag = DEMO_GUEST.tag;
  while (ours.some((_, i) => used.has(tag + i))) tag += ours.length;
  const stays = ours.map((st, i) => (used.has(st.tag) ? { ...st, tag: tag + i, coralSeed: (tag + i) * 37 } : st));
  const ids = new Set(stays.map((st) => st.id));
  const parties = local.parties.filter((p) => p.id === mine.partyId && !remote.parties.some((r) => r.id === p.id));
  const logs = local.logs.filter((l) => ids.has(l.stayId) && !remote.logs.some((r) => r.id === l.id));
  return { ...remote, parties: [...remote.parties, ...parties], stays: [...remote.stays, ...stays], logs: [...remote.logs, ...logs].sort((a, b) => a.at - b.at) };
}

if (typeof window !== "undefined" && liveSync) {
  void startSync({
    get: () => state,
    set: (next) => {
      state = next;
      persist(state);
      emit();
    },
    boot: (remote, local) => keepMine(remote, local),
    loaded: () => {
      loaded = true;
    },
  });
}

/** Every tab writes the whole state, so start each change from the latest copy on disk. */
function fresh() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (valid(parsed)) state = parsed;
  } catch {
    // no storage: this tab's copy is the only copy
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      state = load();
      emit();
    } else if (e.key === ME_KEY || e.key === null) {
      me = readMe();
      state = load();
      emit();
    }
  });
}

export function subscribe(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const getSnapshot = () => snapshot;
export const getMe = () => me;

/** Resort time, including the demo clock. */
export const resortNow = (s: State = state) => Date.now() + s.settings.clockOffsetMs;

const patchLog = (id: string, patch: Partial<Log>) =>
  commit({ ...state, logs: state.logs.map((l) => (l.id === id ? { ...l, ...patch } : l)) });

// ------------------------------------------------------------------ guest

/** Start the demo guest's stay (and their companion's), or return it if it's started. */
export function startStay(): Stay {
  fresh();
  const existing = me ? state.stays.find((s) => s.id === me) : undefined;
  if (existing) return existing;
  const now = resortNow();
  const party: Party = { id: uid(), name: "The Collins party" };
  const used = new Set(state.stays.map((s) => s.tag));
  let tag = DEMO_GUEST.tag;
  while (used.has(tag) || used.has(tag + 1)) tag += 2;
  const base = { last: DEMO_GUEST.last, room: "Beach Villa 12", partyId: party.id, arrived: now - 2 * HOUR, departs: now + 3 * DAY, checkedOut: null, live: true };
  const mine: Stay = { id: uid(), tag, first: DEMO_GUEST.first, pace: "easy", coralName: null, coralSeed: tag * 37, coralColor: 1, ...base };
  const companion: Stay = { id: uid(), tag: tag + 1, first: DEMO_GUEST.companion, pace: "some", coralName: DEMO_GUEST.companionCoral, coralSeed: (tag + 1) * 37, coralColor: 5, ...base };
  const refill = ACTION_BY_ID.refill;
  const theirs: Log = { id: uid(), stayId: companion.id, actionId: refill.id, at: now - 70 * MIN, status: "grown", growth: refill.growth, station: "POOL", resolvedAt: now - 60 * MIN };
  me = mine.id;
  try {
    localStorage.setItem(ME_KEY, mine.id);
  } catch {
    // ignore
  }
  commit({ ...state, parties: [...state.parties, party], stays: [...state.stays, mine, companion], logs: [...state.logs, theirs] });
  return mine;
}

export function updateMyStay(patch: Partial<Pick<Stay, "pace" | "coralName" | "first" | "coralColor">>) {
  fresh();
  if (!me) return;
  const clean = { ...patch };
  if (clean.coralName !== undefined) clean.coralName = clean.coralName?.trim().slice(0, 18) || null;
  commit({ ...state, stays: state.stays.map((s) => (s.id === me ? { ...s, ...clean } : s)) });
}

/** Today's log for an action (not counting ones the host turned down). */
function todays(stayId: string, actionId: string, now: number): Log | undefined {
  return state.logs.find((l) => l.stayId === stayId && l.actionId === actionId && l.status !== "not-today" && dayKey(l.at) === dayKey(now));
}

/** A habit's proof photo, sent to the reef team (or sent again after a retake). */
export function sendProof(actionId: string, photoId: string, hash?: string): Log | null {
  fresh();
  const action = ACTION_BY_ID[actionId];
  if (!me || !action || action.proof !== "photo") return null;
  const now = resortNow();
  const before = todays(me, actionId, now);
  if (before && (before.status === "grown" || before.status === "sent")) return before;
  if (before) {
    if (before.photoId && before.photoId !== photoId) deletePhoto(before.photoId);
    const next = { ...before, status: "sent" as const, photoId, hash, at: now, reason: undefined, hostId: undefined, resolvedAt: undefined };
    patchLog(before.id, next);
    return next;
  }
  const log: Log = { id: uid(), stayId: me, actionId, at: now, status: "sent", growth: action.growth, photoId, hash };
  commit({ ...state, logs: [...state.logs, log] });
  return log;
}

/** "I'm going" to an outing (its host confirms it there), or towels kept (housekeeping does). */
export function imGoing(actionId: string): Log | null {
  fresh();
  const action = ACTION_BY_ID[actionId];
  if (!me || !action || action.proof !== "host") return null;
  const now = resortNow();
  const before = todays(me, actionId, now);
  if (before) return before;
  const log: Log = { id: uid(), stayId: me, actionId, at: now, status: "going", growth: action.growth };
  commit({ ...state, logs: [...state.logs, log] });
  return log;
}

export type ScanResult =
  | { ok: true; log: Log; station: string; card: boolean }
  | { ok: false; why: "unknown" | "done" | "no-guest" | "wrong-card"; code?: string };

/**
 * A code scanned with the phone's camera (its QR opens /s/POOL) or typed in: a water
 * station's (a refill, once a day) or a host's card (that outing, once a day or once a
 * stay). Being there is the proof, so the coral grows straight away. `expect` is the
 * outing the guest was scanning for, so another outing's card is turned down.
 */
export function scanCode(code: string, expect?: string): ScanResult {
  fresh();
  const station = stationByCode(code);
  const card = station ? undefined : cardByCode(code);
  if (!station && !card) return { ok: false, why: "unknown" };
  if (!me) return { ok: false, why: "no-guest" };
  const action = card ? ACTION_BY_ID[card.action] : ACTIONS.find((a) => a.proof === "scan")!;
  if (expect && expect !== action.id) return { ok: false, why: "wrong-card", code: (card ?? station)!.code };
  const now = resortNow();
  const before = card && action.once ? state.logs.find((l) => l.stayId === me && l.actionId === action.id && l.status === "grown") : undefined;
  const today = todays(me, action.id, now);
  if (before || today?.status === "grown") return { ok: false, why: "done" };
  const grownNow = { status: "grown" as const, resolvedAt: now, hostId: card?.hostId, station: (card ?? station)!.code };
  if (today) {
    // "I'm going" earlier: the scan confirms it
    const next = { ...today, ...grownNow, at: now };
    patchLog(today.id, next);
    return { ok: true, log: next, station: card ? action.title : station!.name, card: !!card };
  }
  const log: Log = { id: uid(), stayId: me, actionId: action.id, at: now, growth: action.growth, ...grownNow };
  commit({ ...state, logs: [...state.logs, log] });
  return { ok: true, log, station: card ? action.title : station!.name, card: !!card };
}

/** A water station's code (the old name for scanCode, which also takes host cards). */
export const scanStation = (code: string) => scanCode(code);

/** Fingerprints of every photo already sent this week, by anyone. */
export const sentHashes = (s: State) => s.logs.flatMap((l) => (l.hash ? [l.hash] : []));

/** Take back something not yet confirmed. */
export function cancel(logId: string) {
  fresh();
  const log = state.logs.find((l) => l.id === logId);
  if (!log || log.stayId !== me || log.status === "grown") return;
  if (log.photoId && !log.photoId.startsWith("sample:")) deletePhoto(log.photoId);
  commit({ ...state, logs: state.logs.filter((l) => l.id !== logId) });
}

export function checkOut() {
  fresh();
  if (!me) return;
  const now = resortNow();
  commit({ ...state, stays: state.stays.map((s) => (s.id === me ? { ...s, checkedOut: now } : s)) });
}

export function recordCoralVisit() {
  fresh();
  commit({ ...state, returns: { ...state.returns, coralVisits: state.returns.coralVisits + 1 } });
}

export function bookReturn() {
  fresh();
  commit({ ...state, returns: { ...state.returns, returnStays: state.returns.returnStays + 1 } });
}

// ------------------------------------------------------------------ reef team

export function approve(logId: string, hostId: string) {
  fresh();
  patchLog(logId, { status: "grown", hostId, resolvedAt: resortNow(), reason: undefined });
}

export function askRetake(logId: string, hostId: string, reason: string) {
  fresh();
  patchLog(logId, { status: "retake", hostId, resolvedAt: resortNow(), reason });
}

export function notToday(logId: string, hostId: string) {
  fresh();
  patchLog(logId, { status: "not-today", hostId, resolvedAt: resortNow() });
}

/** What's waiting for the reef team: photos to check and sessions to confirm, oldest first. */
export function queue(s: State) {
  const by = (a: Log, b: Log) => a.at - b.at;
  return {
    photos: s.logs.filter((l) => l.status === "sent").sort(by),
    sessions: s.logs.filter((l) => l.status === "going").sort(by),
  };
}

/** The ids auto-approve would grow now: live guests' photos after 5 s, sessions after 8 s. */
export function dueForAutoApprove(s: State, now: number): string[] {
  if (!s.settings.autoApprove) return [];
  const live = new Set(s.stays.filter((st) => st.live).map((st) => st.id));
  return s.logs
    .filter((l) => live.has(l.stayId))
    .filter((l) => (l.status === "sent" && now - l.at >= AUTO_APPROVE_MS.photo) || (l.status === "going" && now - l.at >= AUTO_APPROVE_MS.host))
    .map((l) => l.id);
}

/** Approve whatever is due (the guest app runs this every second or so). */
export function runAutoApprove(): number {
  fresh();
  const now = resortNow();
  const due = new Set(dueForAutoApprove(state, now));
  if (!due.size) return 0;
  commit({ ...state, logs: state.logs.map((l) => (due.has(l.id) ? { ...l, status: "grown", hostId: checkerOf(l.actionId), resolvedAt: now } : l)) });
  return due.size;
}

// ------------------------------------------------------------------ demo controls

export function setSettings(patch: Partial<Settings>) {
  fresh();
  commit({ ...state, settings: { ...state.settings, ...patch } });
}

/** Move the resort clock: back to now, mid-morning, sunset or night. */
export function jumpClock(to: "now" | "day" | "sunset" | "night") {
  const real = Date.now();
  const hour = { day: 10, sunset: 18.1, night: 21 } as const;
  setSettings({ clockOffsetMs: to === "now" ? 0 : atHour(real, hour[to]) - real });
}

/** How many corals have been planted out this year (the staff Year slider). */
export function setPlanted(n: number) {
  fresh();
  commit({ ...state, season: { ...state.season, planted: Math.max(0, Math.min(YEAR_GOAL, Math.round(n))) } });
}

/** Set this week's total to `total` good things (the staff Demo tab's presets). */
export function setWeekTotal(total: number) {
  fresh();
  const without = weekTotal(state, resortNow()) - state.settings.boost;
  setSettings({ boost: Math.max(-without, Math.round(total) - without) });
}

/** The week's presets for filming. */
export const WEEK_PRESETS = [
  { id: "start", label: "Start of the week", total: 25 },
  { id: "ray", label: "Ray 3 away", total: UNLOCKS[3].at - 3 },
  { id: "all", label: "Everything back", total: UNLOCKS[UNLOCKS.length - 1].at },
] as const;

/** Bring the next sea life back now. */
export function nextSeaLife() {
  fresh();
  const { next } = unlocksFor(weekTotal(state, resortNow()));
  if (!next) return;
  setSettings({ boost: state.settings.boost + next.left });
}

export function resetDemo() {
  me = null;
  try {
    localStorage.removeItem(ME_KEY);
  } catch {
    // ignore
  }
  clearPhotos();
  commit(seed(Date.now()));
}

// ------------------------------------------------------------------ the studio

/**
 * Set the studio up for a take: a fresh resort, mid-morning, nobody else acting and
 * nothing approving itself (the reef team's laptop does that, on camera). The phone
 * starts a new stay as soon as it sees the reset.
 */
export function studioPrepare() {
  resetDemo();
  const real = Date.now();
  setSettings({ simulate: false, autoApprove: false, clockOffsetMs: atHour(real, 10) - real });
}

/**
 * The hook: another guest refills a bottle at the pool right now, so the lobby cuts to
 * their coral. Returns who it was.
 */
export function studioHookGrow(): Stay | null {
  fresh();
  const now = resortNow();
  const guest = state.stays.find((s) => !s.live && !s.checkedOut && s.coralName && s.id !== me && !state.logs.some((l) => l.stayId === s.id && l.actionId === "refill" && dayKey(l.at) === dayKey(now)));
  if (!guest) return null;
  const refill = ACTION_BY_ID.refill;
  const log: Log = { id: uid(), stayId: guest.id, actionId: refill.id, at: now, status: "grown", growth: refill.growth, station: "POOL", resolvedAt: now };
  commit({ ...state, logs: [...state.logs, log] });
  return guest;
}

/** One believable thing another guest did (the lobby runs this while it is open). */
export function simulateOne(random: () => number = Math.random): Log | null {
  fresh();
  const now = resortNow();
  const pending = state.logs.filter((l) => (l.status === "sent" || l.status === "going") && l.stayId !== me && !isLive(l.stayId));
  if (pending.length > 5 || (pending.length > 0 && random() < 0.25)) {
    const l = pending[Math.floor(random() * pending.length)];
    approve(l.id, checkerOf(l.actionId, Math.floor(random() * 2)));
    return state.logs.find((x) => x.id === l.id) ?? null;
  }
  // other guests who have named their coral (a feed line needs a coral to have grown)
  const guests = state.stays.filter((s) => !s.live && !s.checkedOut && s.coralName);
  if (!guests.length) return null;
  const nesting = state.settings.nesting || isNestingSeason(now);
  for (let tries = 0; tries < 12; tries++) {
    const stay = guests[Math.floor(random() * guests.length)];
    const options = ACTIONS.filter((a) => fitsPace(a, stay.pace) && (!a.nesting || nesting));
    const a = options[Math.floor(random() * options.length)];
    if (state.logs.some((l) => l.stayId === stay.id && l.actionId === a.id && (a.once || dayKey(l.at) === dayKey(now)))) continue;
    const checked = a.proof === "scan" || random() < 0.7;
    const log: Log = {
      id: uid(), stayId: stay.id, actionId: a.id, at: now, growth: a.growth,
      status: checked ? "grown" : a.proof === "photo" ? "sent" : "going",
      photoId: a.proof === "photo" ? `sample:${a.id}` : undefined,
      hostId: checked && a.proof !== "scan" ? checkerOf(a.id, Math.floor(random() * 2)) : undefined,
      station: checked && a.proof === "scan" ? STATIONS[Math.floor(random() * STATIONS.length)].code : undefined,
      resolvedAt: checked ? now : undefined,
    };
    commit({ ...state, logs: [...state.logs, log] });
    return log;
  }
  return null;
}

const isLive = (stayId: string) => !!state.stays.find((s) => s.id === stayId)?.live;

// ------------------------------------------------------------------ reading

export const grown = (s: State) => s.logs.filter((l) => l.status === "grown");

/** Growth a guest's coral has earned. */
export const pointsOf = (s: State, stayId: string) => grown(s).reduce((t, l) => t + (l.stayId === stayId ? l.growth : 0), 0);

export const stayLogs = (s: State, stayId: string) => s.logs.filter((l) => l.stayId === stayId).sort((a, b) => a.at - b.at);

export const partyOf = (s: State, partyId: string) => s.stays.filter((st) => st.partyId === partyId);

export const stayByTag = (s: State, tag: number) => s.stays.find((st) => st.tag === tag);

/** Verified actions across the resort this week (what brings the sea life back). */
export function weekTotal(s: State, now: number): number {
  const week = grown(s).filter((l) => (l.resolvedAt ?? l.at) > now - 7 * DAY).length;
  return s.season.weekBase + week + s.settings.boost;
}

export const seaLife = (s: State, now: number) => unlocksFor(weekTotal(s, now));

/**
 * Where the reef stands: the sea life back this week and how busy it is, and how far the
 * year's planting has come (corals planted on the restoration site, and its share of the goal).
 */
export function reefNow(s: State, now: number) {
  const total = weekTotal(s, now);
  const planted = s.season.planted;
  return { total, life: unlocksFor(total).reached, week: weekShare(total), planted, year: Math.min(1, planted / YEAR_GOAL) };
}

/** How dark the reef is (0 day to 1 night) at resort time. */
export const nightOf = (s: State) => nightAmount(resortNow(s));

export function inHouse(s: State, now: number): Stay[] {
  return s.stays.filter((st) => !st.checkedOut && st.arrived <= now && st.departs > now);
}

/** Share of in-house guests whose coral has grown at least once. */
export function participation(s: State, now: number): number {
  const here = inHouse(s, now);
  if (!here.length) return 0;
  const active = new Set(grown(s).map((l) => l.stayId));
  return here.filter((st) => active.has(st.id)).length / here.length;
}

/** The newest growth across the resort, for the lobby feed. */
export function feed(s: State, count = 6) {
  return grown(s)
    .filter((l) => l.resolvedAt)
    .sort((a, b) => b.resolvedAt! - a.resolvedAt!)
    .slice(0, count)
    .map((log) => ({ log, stay: s.stays.find((st) => st.id === log.stayId)!, action: ACTION_BY_ID[log.actionId] }))
    .filter((x) => x.stay?.coralName && x.action);
}

/** Plain counts for the staff page. */
export function impact(s: State, now: number) {
  const g = grown(s);
  const ready = s.stays.filter((st) => pointsOf(s, st.id) >= 10);
  return {
    growing: inHouse(s, now).filter((st) => st.coralName).length,
    ready: ready.filter((st) => !st.checkedOut).length,
    planted: s.season.planted + ready.filter((st) => st.checkedOut).length,
    week: weekTotal(s, now),
    participation: participation(s, now),
    refills: s.season.refills + g.filter((l) => l.actionId === "refill").length,
    towels: s.season.towels + g.filter((l) => l.actionId === "towels").length,
    sessions: g.filter((l) => ACTION_BY_ID[l.actionId]?.session).length,
  };
}

export interface Suggestion {
  action: Action;
  /** today's log for it, if any (or the stay's, for once-a-stay experiences) */
  log?: Log;
  /** "9 am · La Sagesse bay" */
  note?: string;
}

const PRIORITY: Record<Pace, string[]> = {
  easy: ["refill", "towels", "sunscreen", "plate", "market"],
  some: ["nursery", "refill", "turtles", "sunscreen", "earth-lab", "towels", "sculptures", "plate", "market"],
  all: ["beach-clean", "nursery", "mangroves", "turtles", "sculptures", "earth-lab", "refill", "sunscreen", "towels", "plate", "market"],
};

/** Today's three for a guest, by pace and time of day, then everything else they could do. */
export function todayFor(s: State, stay: Stay, now: number): { today: Suggestion[]; more: Suggestion[] } {
  const { hour } = resortClock(now);
  const nesting = s.settings.nesting || isNestingSeason(now);
  const mine = s.logs.filter((l) => l.stayId === stay.id && l.status !== "not-today");
  const logFor = (a: Action) =>
    mine.filter((l) => l.actionId === a.id && (dayKey(l.at) === dayKey(now) || (a.once && l.status === "grown"))).at(-1);
  const order = PRIORITY[stay.pace];
  const rank = (a: Action) => {
    const log = logFor(a);
    const i = order.indexOf(a.id);
    const now_ = hour >= a.best[0] && hour < a.best[1];
    const missed = a.session ? hour > sessionHour(a.session) + 1 : hour >= a.best[1] && a.best[1] < 24;
    // things already on the go today keep their place; then what fits this hour; then the rest
    return (log ? 0 : 1000) + (log ? log.at / 1e13 : 0) + (now_ ? 0 : 100) + (missed ? 200 : 0) + (i < 0 ? 50 : i);
  };
  const note = (a: Action) => (a.session ? `${sessionLabel(a.session)} · ${a.where}` : a.where);
  const offered = ACTIONS.filter((a) => !a.nesting || nesting);
  const fits = offered.filter((a) => fitsPace(a, stay.pace)).sort((a, b) => rank(a) - rank(b));
  const others = offered.filter((a) => !fitsPace(a, stay.pace));
  const toS = (a: Action): Suggestion => ({ action: a, log: logFor(a), note: note(a) });
  // once-a-stay experiences done on an earlier day aren't offered again
  const fresh_ = (a: Action) => !(a.once && logFor(a) && dayKey(logFor(a)!.at) !== dayKey(now));
  const list = fits.filter(fresh_).map(toS);
  return { today: list.slice(0, 3), more: [...list.slice(3), ...others.filter(fresh_).map(toS)] };
}
