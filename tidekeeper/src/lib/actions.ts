// What a guest can do at Six Senses La Sagesse, and how it grows their coral.
// Each thing is checked the way that's natural for it: refills by scanning the code on a
// water station, towels by housekeeping, outings by whoever leads them, and a photo only
// where nobody else could see it (the sunscreen label, an empty plate, what you bought).

export type Pace = "easy" | "some" | "all";
export type Proof = "photo" | "scan" | "host";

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
  /** what to photograph, for photo proofs */
  snap?: string;
  /** host proofs: who confirms it */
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
  { id: "towels", title: "Keep your towels another day", proof: "host", by: "Housekeeping", growth: 1, pace: "easy", best: [6, 12], how: "Hang them up. Housekeeping checks", done: "kept their towels" },
  { id: "sunscreen", title: "Wear reef-safe sunscreen", proof: "photo", growth: 1, pace: "easy", best: [8, 15], once: true, snap: "The label on your sunscreen", how: "Snap the label", done: "switched to reef-safe sunscreen" },
  { id: "plate", title: "Finish your plate", proof: "photo", growth: 1, pace: "easy", best: [12, 22], snap: "Your empty plate", how: "Snap your empty plate", done: "finished their plate" },
  { id: "market", title: "Buy from Grenadian makers", proof: "photo", growth: 1, pace: "some", best: [8, 14], snap: "What you bought", how: "St George's market · snap what you bought", where: "St George's market", done: "bought from Grenadian makers" },
  { id: "nursery", title: "Snorkel the coral nursery", proof: "host", by: "Reef Host", growth: 2, pace: "some", best: [6, 9.5], session: "9:00", where: "La Sagesse bay", once: true, done: "snorkelled the coral nursery" },
  { id: "earth-lab", title: "Make something at Earth Lab", proof: "host", by: "Earth Lab team", growth: 2, pace: "some", best: [8, 11.5], session: "11:00", where: "Earth Lab", done: "made something at Earth Lab" },
  { id: "sculptures", title: "Snorkel the sculpture park", proof: "host", by: "Reef Host", growth: 2, pace: "some", best: [7, 10.5], session: "10:00", where: "Molinere Bay, by boat", once: true, done: "snorkelled the sculpture park" },
  { id: "mangroves", title: "Plant mangroves", proof: "host", by: "Reef Host", growth: 2, pace: "all", best: [12, 16.5], session: "16:00", where: "La Sagesse mangroves", once: true, done: "planted mangroves" },
  { id: "beach-clean", title: "Morning beach clean", proof: "host", by: "Reef Host", growth: 2, pace: "all", best: [5, 8], session: "7:30", where: "La Sagesse beach", done: "joined the beach clean" },
  { id: "turtles", title: "Turtle watch with Ocean Spirits", proof: "host", by: "Ocean Spirits", growth: 2, pace: "some", best: [15, 20.5], session: "20:00", where: "Levera Beach", once: true, nesting: true, done: "watched a leatherback nest" },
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

/** Who checks a thing on the reef team's side: the outing's host, housekeeping, or a Reef Host. */
export const checkerOf = (actionId: string, pick = 0) =>
  cardFor(actionId)?.hostId ?? (actionId === "towels" ? "h-rooms" : pick % 2 ? "h-shem" : "h-kerry");

export const ACTION_BY_ID: Record<string, Action> = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

export const PACES: { id: Pace; title: string; line: string }[] = [
  { id: "easy", title: "Easy", line: "A few little things a day" },
  { id: "some", title: "Some", line: "Little things, and an outing" },
  { id: "all", title: "All in", line: "Snorkel, plant, clean the beach" },
];

const PACE_RANK: Record<Pace, number> = { easy: 0, some: 1, all: 2 };
export const fitsPace = (a: Action, pace: Pace) => PACE_RANK[a.pace] <= PACE_RANK[pace];

/** Why a photo wasn't accepted (the reef team picks one). */
export const RETAKE_REASONS = ["Too dark", "Too blurry", "We can't see it"] as const;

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

/** Sea life that returns as the whole resort's verified actions this week add up. */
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
