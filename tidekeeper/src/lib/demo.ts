// Demo backend: the whole resort in localStorage, shared live between tabs.
// Open the guest app in one tab and /lobby in another: an action on the phone
// lands on the lobby screen through the `storage` event. A live build swaps this
// file for Supabase calls with the same function names.

import { ACTION_BY_ID, ACTIONS, type Action, type Level } from "./data.ts";
import { sqftFromBushels } from "./impact.ts";
import { dayKey, isTurtleNight, isTurtleSeason, nextLow, resortClock } from "./tide.ts";

export interface Stay {
  id: string;
  shell: number;
  first: string;
  last: string;
  room: string;
  podId: string;
  level: Level;
  arrived: number;
  departs: number;
  checkedOut: boolean;
}

export interface Pod {
  id: string;
  name: string;
}

export interface Host {
  id: string;
  name: string;
  post: string;
}

export type LogStatus = "counted" | "waiting" | "not-today";

export interface Log {
  id: string;
  stayId: string;
  actionId: string;
  at: number;
  status: LogStatus;
  bushels: number;
  hostId?: string;
  resolvedAt?: number;
}

export interface DemoSettings {
  clockOffsetMs: number;
  forceTurtleNight: boolean;
  simulate: boolean;
}

export interface State {
  v: 1;
  seededAt: number;
  stays: Stay[];
  pods: Pod[];
  hosts: Host[];
  logs: Log[];
  settings: DemoSettings;
  season: { baseMarks: number; baseSqft: number; goalSqft: number; weekGoalSqft: number };
  returns: { reefVisits: number; perksClaimed: number; tideCards?: number };
}

const KEY = "tidekeeper-demo-v1";
const ME_KEY = "tidekeeper-me-v1";
const DAY = 86_400_000;
const HOUR = 3_600_000;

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

const PARTIES: { pod: string; guests: [string, string][]; level: Level }[] = [
  { pod: "The Okafor family", guests: [["Amara", "Okafor"], ["Chidi", "Okafor"], ["Ada", "Okafor"]], level: "hands" },
  { pod: "Ruiz and Chen", guests: [["Daniel", "Ruiz"], ["Mei", "Chen"]], level: "some" },
  { pod: "The Raman party", guests: [["Priya", "Raman"], ["Arjun", "Raman"], ["Leela", "Raman"], ["Dev", "Raman"]], level: "some" },
  { pod: "Brooks and Weiss", guests: [["Caleb", "Brooks"], ["Hannah", "Weiss"]], level: "light" },
  { pod: "The Bell family", guests: [["Marcus", "Bell"], ["Tasha", "Bell"], ["Miles", "Bell"]], level: "light" },
  { pod: "Alvarez and Park", guests: [["Sofia", "Alvarez"], ["Ethan", "Park"]], level: "hands" },
  { pod: "Nadia Haddad", guests: [["Nadia", "Haddad"]], level: "some" },
  { pod: "The Whitfield party", guests: [["Grace", "Whitfield"], ["Henry", "Whitfield"], ["June", "Whitfield"]], level: "light" },
  { pod: "Laurent and Moreau", guests: [["Theo", "Laurent"], ["Lucas", "Moreau"]], level: "some" },
  { pod: "The Jackson family", guests: [["Imani", "Jackson"], ["Andre", "Jackson"], ["Kofi", "Jackson"]], level: "hands" },
  { pod: "Rahman and Gallagher", guests: [["Aisha", "Rahman"], ["Owen", "Gallagher"]], level: "light" },
  { pod: "Lena Novak", guests: [["Lena", "Novak"]], level: "hands" },
  { pod: "The Simmons party", guests: [["Ruth", "Simmons"], ["Carl", "Simmons"]], level: "light" },
  { pod: "Watanabe and Bianchi", guests: [["Kenji", "Watanabe"], ["Clara", "Bianchi"]], level: "some" },
  { pod: "The Osei family", guests: [["Samuel", "Osei"], ["Efua", "Osei"], ["Kwame", "Osei"]], level: "some" },
  { pod: "Harper and Fitzgerald", guests: [["Miles", "Harper"], ["Zoe", "Fitzgerald"]], level: "light" },
];

const ROOMS = ["Marsh Cottage", "Oak Villa", "Dune Suite", "Creek House", "Bluff Room"];

const HOSTS: Host[] = [
  { id: "h-lottie", name: "Lottie Grant", post: "Earth Lab host" },
  { id: "h-wes", name: "Wes Middleton", post: "Tide Host, reef crew" },
  { id: "h-renee", name: "Renée Ford", post: "Beach host" },
];

export const DEMO_GUEST = { first: "Avery", last: "Collins", shell: 417, companion: "Jordan" };

function suggestedFor(level: Level): Action[] {
  const rank: Record<Level, number> = { light: 0, some: 1, hands: 2 };
  return ACTIONS.filter((a) => rank[a.level] <= rank[level]);
}

/** A believable week of activity, generated the same way every time. */
export function seed(now: number): State {
  const r = rng(20261203);
  const stays: Stay[] = [];
  const pods: Pod[] = [];
  const logs: Log[] = [];
  let shell = 380;

  for (const party of PARTIES) {
    const pod: Pod = { id: uid(), name: party.pod };
    pods.push(pod);
    const arrivedDaysAgo = 1 + Math.floor(r() * 4);
    const arrived = now - arrivedDaysAgo * DAY - Math.floor(r() * 6) * HOUR;
    const departs = now + (1 + Math.floor(r() * 4)) * DAY;
    const room = `${ROOMS[Math.floor(r() * ROOMS.length)]} ${1 + Math.floor(r() * 24)}`;
    for (const [first, last] of party.guests) {
      shell += 1 + Math.floor(r() * 2);
      // Keep No. 0417 and 0418 free for the demo guest and their companion.
      if (shell === DEMO_GUEST.shell || shell === DEMO_GUEST.shell + 1) shell = DEMO_GUEST.shell + 2;
      const stay: Stay = { id: uid(), shell, first, last, room, podId: pod.id, level: party.level, arrived, departs, checkedOut: false };
      stays.push(stay);
      const options = suggestedFor(party.level);
      for (let d = arrivedDaysAgo; d >= 0; d--) {
        const perDay = Math.floor(r() * (party.level === "light" ? 2.4 : 3.4));
        const used = new Set<string>();
        for (let i = 0; i < perDay; i++) {
          const action = options[Math.floor(r() * options.length)];
          if (used.has(action.id) || action.when === "turtle-night") continue;
          used.add(action.id);
          const at = now - d * DAY - Math.floor((2 + r() * 9) * HOUR);
          if (at < arrived || at > now - 10 * 60_000) continue;
          const waiting = action.verify && d === 0 && r() < 0.6;
          logs.push({
            id: uid(),
            stayId: stay.id,
            actionId: action.id,
            at,
            status: waiting ? "waiting" : "counted",
            bushels: action.bushels,
            hostId: action.verify && !waiting ? HOSTS[Math.floor(r() * HOSTS.length)].id : undefined,
            resolvedAt: action.verify && !waiting ? at + 50 * 60_000 : undefined,
          });
        }
      }
    }
  }

  // Make sure the Tide Host queue has something in it on camera.
  const handsOn = stays.filter((s) => s.level === "hands").slice(0, 3);
  handsOn.forEach((s, i) => {
    if (!logs.some((l) => l.stayId === s.id && l.status === "waiting")) {
      const action = i === 2 ? ACTION_BY_ID["earth-lab"] : ACTION_BY_ID["shell-bagging"];
      logs.push({ id: uid(), stayId: s.id, actionId: action.id, at: now - (25 + i * 9) * 60_000, status: "waiting", bushels: action.bushels });
    }
  });

  logs.sort((a, b) => a.at - b.at);
  return {
    v: 1,
    seededAt: now,
    stays,
    pods,
    hosts: HOSTS,
    logs,
    settings: { clockOffsetMs: 0, forceTurtleNight: false, simulate: true },
    season: { baseMarks: 540, baseSqft: 1048, goalSqft: 1600, weekGoalSqft: 120 },
    returns: { reefVisits: 214, perksClaimed: 37, tideCards: 61 },
  };
}

// ------------------------------------------------------------------ store

type Listener = () => void;
const listeners = new Set<Listener>();
let state: State = load();
let me: string | null = readMe();

function load(): State {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as State;
      if (parsed?.v === 1 && Array.isArray(parsed.stays)) return parsed;
    }
  } catch {
    // corrupted or blocked storage: start fresh
  }
  const fresh = seed(Date.now());
  persist(fresh);
  return fresh;
}

function readMe(): string | null {
  try {
    return localStorage.getItem(ME_KEY);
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

let snapshot = { state, me };
function emit() {
  snapshot = { state, me };
  listeners.forEach((l) => l());
}

function commit(next: State) {
  state = next;
  persist(state);
  emit();
}

/** Every tab writes the whole state, so start each change from the latest copy on
 *  disk; otherwise the lobby's simulated guest could undo a switch the staff tab just set. */
function fresh() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as State;
    if (parsed?.v === 1 && Array.isArray(parsed.stays)) state = parsed;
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

/** Resort time, including the staff demo clock offset. */
export const resortNow = (s: State = state) => Date.now() + s.settings.clockOffsetMs;

export function turtleNight(s: State, now: number): boolean {
  return s.settings.forceTurtleNight || isTurtleNight(now);
}

// ------------------------------------------------------------------ guest actions

export function startStay(): Stay {
  fresh();
  const existing = me ? state.stays.find((s) => s.id === me) : undefined;
  if (existing) return existing;
  const now = resortNow();
  const pod: Pod = { id: uid(), name: "The Collins party" };
  const used = new Set(state.stays.map((s) => s.shell));
  let shell = DEMO_GUEST.shell;
  while (used.has(shell)) shell++;
  const base = { last: DEMO_GUEST.last, room: "Marsh Cottage 12", podId: pod.id, arrived: now - 2 * HOUR, departs: now + 3 * DAY, checkedOut: false };
  const mine: Stay = { id: uid(), shell, first: DEMO_GUEST.first, level: "light", ...base };
  const companion: Stay = { id: uid(), shell: shell + 1, first: DEMO_GUEST.companion, level: "some", ...base };
  const refill = ACTION_BY_ID.refill;
  const companionLog: Log = { id: uid(), stayId: companion.id, actionId: refill.id, at: now - 70 * 60_000, status: "counted", bushels: refill.bushels };
  me = mine.id;
  try {
    localStorage.setItem(ME_KEY, mine.id);
  } catch {
    // ignore
  }
  commit({ ...state, pods: [...state.pods, pod], stays: [...state.stays, mine, companion], logs: [...state.logs, companionLog] });
  return mine;
}

export function updateMyStay(patch: Partial<Pick<Stay, "level" | "first">>) {
  fresh();
  if (!me) return;
  commit({ ...state, stays: state.stays.map((s) => (s.id === me ? { ...s, ...patch } : s)) });
}

/** Log something done today. Hands-on actions wait for a Tide Host. Habits count once a day. */
export function logAction(actionId: string): Log | null {
  fresh();
  const action = ACTION_BY_ID[actionId];
  if (!me || !action) return null;
  const now = resortNow();
  const already = state.logs.find(
    (l) => l.stayId === me && l.actionId === actionId && l.status !== "not-today" && dayKey(l.at) === dayKey(now),
  );
  if (already) return already;
  const log: Log = { id: uid(), stayId: me, actionId, at: now, status: action.verify ? "waiting" : "counted", bushels: action.bushels };
  commit({ ...state, logs: [...state.logs, log] });
  return log;
}

export function undoLog(logId: string) {
  fresh();
  const log = state.logs.find((l) => l.id === logId);
  if (!log || log.stayId !== me) return;
  commit({ ...state, logs: state.logs.filter((l) => l.id !== logId) });
}

export function checkOut() {
  fresh();
  if (!me) return;
  commit({ ...state, stays: state.stays.map((s) => (s.id === me ? { ...s, checkedOut: true } : s)) });
}

export function recordReefVisit() {
  fresh();
  commit({ ...state, returns: { ...state.returns, reefVisits: state.returns.reefVisits + 1 } });
}

export function claimReturnPerk() {
  fresh();
  commit({ ...state, returns: { ...state.returns, perksClaimed: state.returns.perksClaimed + 1 } });
}

// ------------------------------------------------------------------ staff

export function resolveLog(logId: string, ok: boolean, hostId: string, bushels?: number) {
  fresh();
  const now = resortNow();
  commit({
    ...state,
    logs: state.logs.map((l) =>
      l.id === logId
        ? { ...l, status: ok ? "counted" : "not-today", hostId, resolvedAt: now, bushels: bushels ?? l.bushels }
        : l,
    ),
  });
}

export function setDemoSettings(patch: Partial<DemoSettings>) {
  fresh();
  commit({ ...state, settings: { ...state.settings, ...patch } });
}

export function resetDemo() {
  me = null;
  try {
    localStorage.removeItem(ME_KEY);
  } catch {
    // ignore
  }
  commit(seed(Date.now()));
}

/** One believable thing another guest did (the lobby runs this while it is open). */
export function simulateOne(random: () => number = Math.random): Log | null {
  fresh();
  const now = resortNow();
  const waiting = state.logs.filter((l) => l.status === "waiting" && l.stayId !== me);
  if (waiting.length > 4 || (waiting.length > 0 && random() < 0.25)) {
    const l = waiting[Math.floor(random() * waiting.length)];
    resolveLog(l.id, true, state.hosts[Math.floor(random() * state.hosts.length)].id);
    return state.logs.find((x) => x.id === l.id) ?? null;
  }
  const guests = state.stays.filter((s) => s.id !== me && !s.checkedOut);
  for (let tries = 0; tries < 12; tries++) {
    const stay = guests[Math.floor(random() * guests.length)];
    const options = suggestedFor(stay.level).filter((a) => a.when !== "turtle-night" || turtleNight(state, now));
    const action = options[Math.floor(random() * options.length)];
    const done = state.logs.some((l) => l.stayId === stay.id && l.actionId === action.id && dayKey(l.at) === dayKey(now));
    if (done) continue;
    const log: Log = { id: uid(), stayId: stay.id, actionId: action.id, at: now, status: action.verify ? "waiting" : "counted", bushels: action.bushels };
    commit({ ...state, logs: [...state.logs, log] });
    return log;
  }
  return null;
}

// ------------------------------------------------------------------ reading

export const logSqft = (l: Log) => sqftFromBushels(l.bushels);
export const counted = (s: State) => s.logs.filter((l) => l.status === "counted");

export function sumSqft(logs: Log[]): number {
  return logs.reduce((t, l) => t + logSqft(l), 0);
}

export function weekLogs(s: State, now: number): Log[] {
  return counted(s).filter((l) => l.at > now - 7 * DAY);
}

export function seasonSqft(s: State): number {
  return s.season.baseSqft + sumSqft(counted(s));
}

export function stayLogs(s: State, stayId: string): Log[] {
  return s.logs.filter((l) => l.stayId === stayId).sort((a, b) => a.at - b.at);
}

export function podStays(s: State, podId: string): Stay[] {
  return s.stays.filter((st) => st.podId === podId);
}

export function podSqft(s: State, podId: string): number {
  const ids = new Set(podStays(s, podId).map((st) => st.id));
  return sumSqft(counted(s).filter((l) => ids.has(l.stayId)));
}

export function inHouse(s: State, now: number): Stay[] {
  return s.stays.filter((st) => !st.checkedOut && st.arrived <= now && st.departs > now);
}

/** Share of in-house guests who have done at least one thing. */
export function participation(s: State, now: number): number {
  const here = inHouse(s, now);
  if (!here.length) return 0;
  const active = new Set(s.logs.filter((l) => l.status !== "not-today").map((l) => l.stayId));
  return here.filter((st) => active.has(st.id)).length / here.length;
}

export interface Suggestion {
  action: Action;
  log?: Log; // today's log, if any
  note?: string; // "Low tide 4:10 pm"
}

/** Today's three, in order, for this guest's level. */
export function suggestionsFor(s: State, stay: Stay, now: number): { today: Suggestion[]; more: Suggestion[] } {
  const night = turtleNight(s, now);
  const season = isTurtleSeason(now) || s.settings.forceTurtleNight;
  const { hour } = resortClock(now);
  const todays = new Map(
    s.logs
      .filter((l) => l.stayId === stay.id && dayKey(l.at) === dayKey(now) && l.status !== "not-today")
      .map((l) => [l.actionId, l] as const),
  );
  const low = nextLow(now);
  const available = suggestedFor(stay.level).filter((a) => {
    if (a.when === "turtle-night") return season && (night || hour >= 17);
    return true;
  });
  const priority: Record<Level, string[]> = {
    light: ["lights-out", "keep-linens", "refill", "clean-plate", "bike", "gullah-market", "earth-lab"],
    some: ["lights-out", "earth-lab", "keep-linens", "refill", "clean-plate", "bike", "gullah-market"],
    hands: ["lights-out", "shell-bagging", "beach-sweep", "earth-lab", "keep-linens", "refill", "clean-plate", "bike", "gullah-market"],
  };
  const order = priority[stay.level];
  const sorted = [...available].sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const toSuggestion = (a: Action): Suggestion => ({
    action: a,
    log: todays.get(a.id),
    note: a.when === "low-tide" ? `Next low tide ${timeOnly(low)}` : a.where,
  });
  const all = sorted.map(toSuggestion);
  const rest = ACTIONS.filter((a) => !available.includes(a) && a.when !== "turtle-night").map(toSuggestion);
  return { today: all.slice(0, 3), more: [...all.slice(3), ...rest] };
}

const tFmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
const timeOnly = (t: number) => tFmt.format(new Date(t)).replace("AM", "am").replace("PM", "pm");

export const getMe = () => me;
