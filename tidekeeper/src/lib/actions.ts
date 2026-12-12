// What a guest can do at Six Senses La Sagesse, and how it grows their coral.
// Nobody approves anything. Each thing is counted by something the resort already runs:
// refills by the code on a water station, outings by the host's card scanned there, and
// the rest by the resort's own systems (housekeeping's room-status round, the tills at the
// restaurant, the boutique and the dive shop), all charged or logged to the guest's room.

export type Pace = "easy" | "some" | "all";
/** scan: a water station's code · card: the outing host's card · system: one of the resort's own systems */
export type Proof = "scan" | "card" | "system";

/** The resort systems that already know what a guest did, and who stands behind each. */
export const SYSTEMS = {
  rooms: { name: "Housekeeping", counted: "Counted on housekeeping's round", hostId: "h-rooms" },
  dining: { name: "Restaurant till · Eat With Six Senses", counted: "Counted from your bill", hostId: undefined },
  boutique: { name: "Boutique till", counted: "Counted at the boutique till", hostId: undefined },
  dive: { name: "Dive shop", counted: "Counted at the dive shop", hostId: undefined },
} as const;
export type SystemId = keyof typeof SYSTEMS;

export interface Action {
  id: string;
  title: string;
  proof: Proof;
  /** how much it grows your coral: 1 for a habit, 2 for an experience */
  growth: 1 | 2;
  /** the lightest pace it's suggested for */
  pace: Pace;
  /** hours of the day (resort time) when it's the thing to do now */
  best: [number, number];
  /** system proofs: which of the resort's systems counts it */
  via?: SystemId;
  /** the guest says so first (towels: housekeeping sees the request on its round) */
  ask?: string;
  /** card proofs: who leads it */
  by?: string;
  /** the line under the title on Today, for things without a session */
  how?: string;
  where?: string;
  /** experiences: when the session starts, "9:00" */
  session?: string;
  /** done once a stay (the rest are once a day) */
  once?: boolean;
  /** only offered in leatherback nesting season */
  nesting?: boolean;
  /** "Avery's coral Kai grew" after a guest "…" (lobby and staff) */
  done: string;
}

export const ACTIONS: Action[] = [
  { id: "refill", title: "Refill your bottle", proof: "scan", growth: 1, pace: "easy", best: [7, 18], how: "Scan the code on any water station", done: "refilled a bottle" },
  { id: "towels", title: "Keep your towels another day", proof: "system", via: "rooms", ask: "Keep them", growth: 1, pace: "easy", best: [6, 12], how: "Counted on housekeeping's round", done: "kept their towels" },
  { id: "sunscreen", title: "Switch to mineral sunscreen", proof: "system", via: "dive", growth: 1, pace: "easy", best: [8, 15], once: true, how: "Oxybenzone-free, from the dive shop, signed to your villa", where: "The dive shop", done: "switched to mineral sunscreen" },
  { id: "lionfish", title: "Order the lionfish", proof: "system", via: "dining", growth: 1, pace: "easy", best: [12, 22], how: "An invasive fish that eats young reef fish, bought from local fishers for the Eat With Six Senses menu. Counted from your bill", done: "ordered the lionfish" },
  { id: "market", title: "Buy from Grenadian makers", proof: "system", via: "boutique", growth: 1, pace: "some", best: [8, 18], how: "The makers' table in the boutique, counted at the till", where: "The boutique", done: "bought from Grenadian makers" },
  { id: "nursery", title: "Snorkel the coral nursery", proof: "card", by: "Reef Host", growth: 2, pace: "some", best: [6, 9.5], session: "9:00", where: "La Sagesse bay", once: true, done: "snorkelled the coral nursery" },
  { id: "earth-lab", title: "Make something at Earth Lab", proof: "card", by: "Earth Lab team", growth: 2, pace: "some", best: [8, 11.5], session: "11:00", where: "Earth Lab", done: "made something at Earth Lab" },
  { id: "sculptures", title: "Snorkel the sculpture park", proof: "card", by: "Reef Host", growth: 2, pace: "some", best: [7, 10.5], session: "10:00", where: "Molinere Bay, by boat", once: true, done: "snorkelled the sculpture park" },
  { id: "mangroves", title: "Plant mangroves", proof: "card", by: "Reef Host", growth: 2, pace: "all", best: [12, 16.5], session: "16:00", where: "La Sagesse mangroves", once: true, done: "planted mangroves" },
  { id: "beach-clean", title: "Morning beach clean", proof: "card", by: "Reef Host", growth: 2, pace: "all", best: [5, 8], session: "7:30", where: "La Sagesse beach", done: "joined the beach clean" },
  { id: "turtles", title: "Turtle watch with Ocean Spirits", proof: "card", by: "Ocean Spirits", growth: 2, pace: "some", best: [15, 20.5], session: "20:00", where: "Levera Beach", once: true, nesting: true, done: "watched a leatherback nest" },
];

/** Water stations round the resort. Each has a QR code with its word printed underneath. */
export const STATIONS = [
  { code: "POOL", name: "the pool bar" },
  { code: "BEACH", name: "the beach hut" },
  { code: "SPA", name: "the spa" },
  { code: "LOBBY", name: "reception" },
] as const;

export const stationByCode = (code: string) => STATIONS.find((s) => s.code === code.trim().toUpperCase());

/**
 * Outings are checked by whoever leads them: each host carries a card with a QR code (and
 * its word printed underneath) and the guest scans it there, at the dive or the workshop.
 * Being there is the proof, so the coral grows straight away and the host gets the credit.
 */
export const HOST_CARDS = [
  { code: "NURSERY", action: "nursery", hostId: "h-shem" },
  { code: "MOLINERE", action: "sculptures", hostId: "h-shem" },
  { code: "EARTHLAB", action: "earth-lab", hostId: "h-nadine" },
  { code: "MANGROVES", action: "mangroves", hostId: "h-kerry" },
  { code: "CLEANUP", action: "beach-clean", hostId: "h-kerry" },
  { code: "TURTLES", action: "turtles", hostId: "h-kerry" },
] as const;

export const cardByCode = (code: string) => HOST_CARDS.find((c) => c.code === code.trim().toUpperCase());
export const cardFor = (actionId: string) => HOST_CARDS.find((c) => c.action === actionId);

/** Who stands behind a thing that counted: the outing's host, or housekeeping for towels. */
export const checkerOf = (actionId: string): string | undefined => {
  const a = ACTIONS.find((x) => x.id === actionId);
  return cardFor(actionId)?.hostId ?? (a?.via ? SYSTEMS[a.via].hostId : undefined);
};

/** Where a counted thing came from, for the feed: "Housekeeping", "Restaurant till", "Water station · POOL". */
export function sourceOf(actionId: string, station?: string): string {
  const a = ACTIONS.find((x) => x.id === actionId);
  if (!a) return "";
  if (a.proof === "scan") return station ? `Water station · ${station}` : "Water station";
  if (a.proof === "card") return station ? `Host card · ${station}` : "Host card";
  return a.via ? SYSTEMS[a.via].name : "";
}

export const ACTION_BY_ID: Record<string, Action> = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

export const PACES: { id: Pace; title: string; line: string }[] = [
  { id: "easy", title: "Easy", line: "A few little things a day" },
  { id: "some", title: "Some", line: "Little things, and an outing" },
  { id: "all", title: "All in", line: "Snorkel, plant, clean the beach" },
];

const PACE_RANK: Record<Pace, number> = { easy: 0, some: 1, all: 2 };
export const fitsPace = (a: Action, pace: Pace) => PACE_RANK[a.pace] <= PACE_RANK[pace];

// ------------------------------------------------------------------ your coral

/** A coral's life in the nursery, by growth earned. */
export const STAGES = [
  { at: 0, name: "Fragment" },
  { at: 1, name: "Sprouting" },
  { at: 3, name: "Branching" },
  { at: 6, name: "Thriving" },
  { at: 10, name: "Ready for the reef" },
] as const;

export interface Stage {
  index: number;
  name: string;
  /** the next stage and how much growth it needs, if any */
  next?: { name: string; left: number };
}

export function stageOf(points: number): Stage {
  let index = 0;
  STAGES.forEach((s, i) => {
    if (points >= s.at) index = i;
  });
  const n = STAGES[index + 1];
  return { index, name: STAGES[index].name, next: n ? { name: n.name, left: n.at - points } : undefined };
}

/** How grown the 3D coral looks (0 to 1), easing between stages. */
export function coralGrowth(points: number): number {
  const look = [0.14, 0.3, 0.5, 0.74, 1];
  const p = Math.max(0, points);
  for (let i = 0; i < STAGES.length - 1; i++) {
    const a = STAGES[i].at, b = STAGES[i + 1].at;
    if (p < b) return look[i] + ((p - a) / (b - a)) * (look[i + 1] - look[i]);
  }
  return 1;
}

/** Names to tap when naming a coral: Grenada is the Spice Isle. */
export const CORAL_NAMES = [
  "Nutmeg", "Cocoa", "Sorrel", "Kai", "Mace", "Clove", "Pearl", "Bonito",
  "Calla", "Mango", "Saffron", "Ginger", "Tamarind", "Vanilla", "Isla", "Juno",
];

export function suggestNames(seed: number, taken: string[] = []): string[] {
  const free = CORAL_NAMES.filter((n) => !taken.includes(n));
  const out: string[] = [];
  let i = Math.abs(seed) % free.length;
  while (out.length < 3 && out.length < free.length) {
    out.push(free[i % free.length]);
    i += 5;
  }
  return out;
}

// ------------------------------------------------------------------ the reef, together

/** Sea life that returns as the whole resort's counted actions this week add up. */
export const UNLOCKS = [
  { step: "tang", name: "Blue tang", at: 60 },
  { step: "parrot", name: "Parrotfish", at: 140 },
  { step: "turtle", name: "Hawksbill turtle", at: 230 },
  { step: "ray", name: "Spotted eagle ray", at: 330 },
  { step: "spawning", name: "Coral spawning", at: 450 },
] as const;

/** How busy a week's reef is (0 to 1): its total as a share of everything it can bring back. */
export const weekShare = (total: number) => Math.max(0, Math.min(1, total / UNLOCKS[UNLOCKS.length - 1].at));

/**
 * The year's goal for the restoration site: corals grown on the nursery trees and
 * planted back out on the rubble patch beside them.
 */
export const YEAR_GOAL = 300;

/** How many unlocks a week's total has reached (0 to 5), and the next one. */
export function unlocksFor(total: number) {
  const reached = UNLOCKS.filter((u) => total >= u.at).length;
  const next = UNLOCKS[reached];
  return { reached, next: next ? { name: next.name, left: next.at - total } : undefined };
}

export const RESORT = {
  brand: "Six Senses",
  property: "La Sagesse",
  place: "Grenada",
  disclosure:
    "A student concept for the DECA × EHL Hospitality Sustainability Innovation Challenge. Not affiliated with or endorsed by Six Senses or IHG.",
};
