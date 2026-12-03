// What a guest can do at Six Senses La Sagesse, and how it grows their coral.
// Habits are proved with a photo the reef team checks; experiences are confirmed by a
// Reef Host at the session. Everything here is practical at the resort or on the island.

export type Pace = "easy" | "some" | "all";
export type Proof = "photo" | "host";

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
  { id: "refill", title: "Refill your bottle", proof: "photo", growth: 1, pace: "easy", best: [7, 18], snap: "Your bottle at a water station", done: "refilled a bottle" },
  { id: "towels", title: "Keep your towels", proof: "photo", growth: 1, pace: "easy", best: [6, 12], snap: "Your towels hung up to use again", done: "kept their towels" },
  { id: "sunscreen", title: "Wear reef-safe sunscreen", proof: "photo", growth: 1, pace: "easy", best: [8, 15], snap: "The label on your sunscreen", done: "wore reef-safe sunscreen" },
  { id: "plate", title: "Finish your plate", proof: "photo", growth: 1, pace: "easy", best: [12, 22], snap: "Your empty plate", done: "finished their plate" },
  { id: "lights-out", title: "Lights out for nesting turtles", proof: "photo", growth: 1, pace: "easy", best: [18, 24], snap: "Curtains closed, lights off", nesting: true, done: "turned their lights out for the turtles" },
  { id: "market", title: "Buy from Grenadian makers", proof: "photo", growth: 1, pace: "some", best: [8, 14], snap: "What you bought", where: "St George's market", done: "bought from Grenadian makers" },
  { id: "nursery", title: "Snorkel the coral nursery", proof: "host", growth: 2, pace: "some", best: [6, 9.5], session: "9:00", where: "La Sagesse bay", once: true, done: "snorkelled the coral nursery" },
  { id: "earth-lab", title: "Make something at Earth Lab", proof: "host", growth: 2, pace: "some", best: [8, 11.5], session: "11:00", where: "Earth Lab", done: "made something at Earth Lab" },
  { id: "sculptures", title: "Snorkel the sculpture park", proof: "host", growth: 2, pace: "some", best: [7, 10.5], session: "10:00", where: "Molinere Bay, by boat", once: true, done: "snorkelled the sculpture park" },
  { id: "mangroves", title: "Plant mangroves", proof: "host", growth: 2, pace: "all", best: [12, 16.5], session: "16:00", where: "La Sagesse mangroves", once: true, done: "planted mangroves" },
  { id: "beach-clean", title: "Morning beach clean", proof: "host", growth: 2, pace: "all", best: [5, 8], session: "7:30", where: "La Sagesse beach", done: "joined the beach clean" },
];

export const ACTION_BY_ID: Record<string, Action> = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

export const PACES: { id: Pace; title: string; line: string }[] = [
  { id: "easy", title: "Easy", line: "Small habits" },
  { id: "some", title: "Some", line: "Habits and an outing" },
  { id: "all", title: "All in", line: "Snorkel, plant, clean up" },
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
  "Calla", "Mango", "Saffron", "Coral", "Tamarind", "Marley", "Isla", "Juno",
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
