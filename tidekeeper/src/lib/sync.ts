/**
 * Live sync between the demo's screens: the guest's phone, the reef team's laptop and
 * the lobby TV. The resort's state is kept as rows in one Supabase table (a row per
 * stay, party, host and log, and one for everything else); each screen sends only the
 * rows its changes touched and hears everyone else's over realtime. Proof photos go to a
 * storage bucket so the laptop can show the phone's photo.
 *
 * Without the two VITE_SUPABASE_ variables nothing here runs and every screen keeps its
 * own copy in the browser, as before.
 */
import { inStudio } from "./mode.ts";
import type { State } from "./store.ts";

export type Kind = "meta" | "stay" | "party" | "host" | "log";
/** The shape of the resort's state. A shared copy in an older shape is replaced, not merged. */
export const STATE_VERSION = 4;
export interface Row {
  kind: Kind;
  id: string;
  body: unknown;
}

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const URL = env.VITE_SUPABASE_URL ?? "";
const KEY = env.VITE_SUPABASE_ANON_KEY ?? "";
// the studio films on this browser alone (see mode.ts)
export const liveSync = !!(URL && KEY) && !inStudio;
const TABLE = "tk_rows";
const BUCKET = "tk-proofs";

export const rowKey = (kind: string, id: string) => `${kind}:${id}`;

// ------------------------------------------------------------------ pure parts

/** A state as rows. */
export function toRows(s: State): Row[] {
  const { stays, parties, hosts, logs, ...meta } = s;
  return [
    { kind: "meta", id: "resort", body: meta },
    ...stays.map((x): Row => ({ kind: "stay", id: x.id, body: x })),
    ...parties.map((x): Row => ({ kind: "party", id: x.id, body: x })),
    ...hosts.map((x): Row => ({ kind: "host", id: x.id, body: x })),
    ...logs.map((x): Row => ({ kind: "log", id: x.id, body: x })),
  ];
}

const byTime = (a: { at: number; id: string }, b: { at: number; id: string }) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Rows back into a state (null without the resort's own row). The table keeps no order,
 * so every screen sorts the same way: stays by arrival, parties by their first stay,
 * hosts by id, logs by time.
 */
export function fromRows(rows: Row[]): State | null {
  const meta = rows.find((r) => r.kind === "meta")?.body as Omit<State, "stays" | "parties" | "hosts" | "logs"> | undefined;
  if (!meta) return null;
  const of = <T,>(k: Kind) => rows.filter((r) => r.kind === k).map((r) => r.body as T);
  // a room shares one coral (and its tag), so the id settles the order within it
  const stays = of<State["stays"][number]>("stay").sort((a, b) => a.arrived - b.arrived || a.tag - b.tag || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const first = (id: string) => {
    const i = stays.findIndex((st) => st.partyId === id);
    return i < 0 ? stays.length : i;
  };
  return {
    ...meta,
    stays,
    parties: of<State["parties"][number]>("party").sort((a, b) => first(a.id) - first(b.id) || byId(a, b)),
    hosts: of<State["hosts"][number]>("host").sort(byId),
    logs: of<State["logs"][number]>("log").sort(byTime),
  } as State;
}

/**
 * What to send: rows whose content differs from what was last sent or heard (`known`,
 * row key to JSON), and rows that are gone. `known` is updated to match `next`.
 */
export function diffState(known: Map<string, string>, next: State) {
  const upserts: Row[] = [];
  const seen = new Set<string>();
  for (const row of toRows(next)) {
    const k = rowKey(row.kind, row.id);
    seen.add(k);
    const json = JSON.stringify(row.body);
    if (known.get(k) !== json) {
      known.set(k, json);
      upserts.push(row);
    }
  }
  const deletes: { kind: Kind; id: string }[] = [];
  for (const k of [...known.keys()]) {
    if (seen.has(k)) continue;
    known.delete(k);
    const i = k.indexOf(":");
    deletes.push({ kind: k.slice(0, i) as Kind, id: k.slice(i + 1) });
  }
  return { upserts, deletes };
}

/** One row from another screen, applied to a state (`body` null when it was deleted). */
export function applyRow(s: State, kind: Kind, id: string, body: unknown | null): State {
  if (kind === "meta") return body ? ({ ...(body as object), stays: s.stays, parties: s.parties, hosts: s.hosts, logs: s.logs } as State) : s;
  const field = ({ stay: "stays", party: "parties", host: "hosts", log: "logs" } as const)[kind];
  const list = s[field] as { id: string }[];
  const at = list.findIndex((x) => x.id === id);
  let next: { id: string }[];
  if (body === null) next = at < 0 ? list : list.filter((x) => x.id !== id);
  else if (at < 0) next = [...list, body as { id: string }];
  else next = list.map((x, i) => (i === at ? (body as { id: string }) : x));
  if (next === list) return s;
  if (kind === "log") next = [...(next as State["logs"])].sort(byTime);
  return { ...s, [field]: next } as State;
}

// ------------------------------------------------------------------ the live connection

type Client = import("@supabase/supabase-js").SupabaseClient;
let client: Client | null = null;
const known = new Map<string, string>();
let ready = false;

export interface SyncHooks {
  /** the state on this screen now */
  get(): State;
  /** another screen changed something: show this (and don't send it back) */
  set(s: State): void;
  /** the first load from the server: merge in anything only this screen has */
  boot(remote: State, local: State): State;
  /** the shared reef has loaded (or couldn't be): from now on changes are news */
  loaded(): void;
}

/** Connect, load the shared state (or seed it from this screen's), and listen. */
export async function startSync(hooks: SyncHooks) {
  if (!liveSync || client) return;
  const { createClient } = await import("@supabase/supabase-js");
  client = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

  // changes from other screens, gathered up and applied a few at a time
  let queue: { kind: Kind; id: string; body: unknown | null }[] = [];
  let timer = 0;
  const flush = () => {
    timer = 0;
    if (!ready) return;
    let s = hooks.get();
    let changed = false;
    for (const c of queue) {
      const k = rowKey(c.kind, c.id);
      const json = c.body === null ? null : JSON.stringify(c.body);
      if (json === (known.get(k) ?? null)) continue;
      if (json === null) known.delete(k);
      else known.set(k, json);
      s = applyRow(s, c.kind, c.id, c.body);
      changed = true;
    }
    queue = [];
    if (changed) hooks.set(s);
  };
  client
    .channel("tk-rows")
    .on("postgres_changes", { event: "*", schema: "public", table: TABLE }, (p) => {
      const row = (p.eventType === "DELETE" ? p.old : p.new) as { kind?: Kind; id?: string; body?: unknown };
      if (!row.kind || !row.id) return;
      queue.push({ kind: row.kind, id: row.id, body: p.eventType === "DELETE" ? null : (row.body ?? null) });
      if (!timer) timer = window.setTimeout(flush, 60);
    })
    .subscribe();

  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from(TABLE).select("kind,id,body").range(from, from + 999);
    if (error) {
      console.warn("Live sync is off: the shared reef couldn't be loaded.", error.message);
      client = null;
      hooks.loaded();
      hooks.set(hooks.get());
      return;
    }
    rows.push(...(data as Row[]));
    if (data.length < 1000) break;
  }
  const remote = fromRows(rows);
  // every row the server has is known, so a replaced shared copy's old rows get deleted
  for (const r of rows) known.set(rowKey(r.kind, r.id), JSON.stringify(r.body));
  if (remote && remote.v === STATE_VERSION) {
    const merged = hooks.boot(remote, hooks.get());
    ready = true;
    hooks.loaded();
    hooks.set(merged);
    send(merged);
  } else {
    // nobody has started the shared reef yet (or it's in an older shape): this screen's becomes it
    ready = true;
    hooks.loaded();
    hooks.set(hooks.get());
    send(hooks.get());
  }
  flush();
}

/**
 * This screen changed something: send the rows it touched. Before the shared reef has
 * loaded there's nothing to send to: the first load merges this screen's latest copy.
 */
export function pushState(next: State) {
  if (!liveSync || !ready) return;
  send(next);
}

function send(next: State) {
  if (!client) return;
  const { upserts, deletes } = diffState(known, next);
  const c = client;
  const now = new Date().toISOString();
  void (async () => {
    for (let i = 0; i < upserts.length; i += 400) {
      const chunk = upserts.slice(i, i + 400).map((r) => ({ ...r, updated_at: now }));
      const { error } = await c.from(TABLE).upsert(chunk, { onConflict: "kind,id" });
      if (error) console.warn("Live sync: couldn't save a change.", error.message);
    }
    const byKind = new Map<Kind, string[]>();
    for (const d of deletes) byKind.set(d.kind, [...(byKind.get(d.kind) ?? []), d.id]);
    for (const [kind, ids] of byKind) {
      for (let i = 0; i < ids.length; i += 100) {
        const { error } = await c.from(TABLE).delete().eq("kind", kind).in("id", ids.slice(i, i + 100));
        if (error) console.warn("Live sync: couldn't remove a row.", error.message);
      }
    }
  })();
}

// ------------------------------------------------------------------ photos

/** Where a shared proof photo lives (public, so the reef team's laptop can show it). */
export const sharedPhotoUrl = (id: string) => (liveSync ? `${URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(id)}.jpg` : null);

/** Upload a proof photo (a JPEG data URL) for the other screens. Resolves false on failure. */
export async function uploadPhoto(id: string, dataUrl: string): Promise<boolean> {
  if (!liveSync) return false;
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const c = client ?? createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const blob = await (await fetch(dataUrl)).blob();
    const { error } = await c.storage.from(BUCKET).upload(`${id}.jpg`, blob, { contentType: "image/jpeg", upsert: false });
    return !error;
  } catch {
    return false;
  }
}
