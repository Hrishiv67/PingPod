// One honest unit: square feet of oyster reef.
// SCORE (SCDNR): about 3 bushels of recycled shell build 10 square feet of reef.

export const SQFT_PER_BUSHEL = 10 / 3;

export function sqftFromBushels(bushels: number): number {
  return bushels * SQFT_PER_BUSHEL;
}

/** 0.67 → "0.7", 12.4 → "12", 1543.2 → "1,543" */
export function formatSqft(sqft: number): string {
  if (sqft > 0 && sqft < 10) return (Math.round(sqft * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
  return Math.round(sqft).toLocaleString("en-US");
}

const FLOOR_TILE = 1; // a 12-inch floor tile
const PARKING_SPACE = 162; // 9 × 18 ft
const TENNIS_COURT = 2808; // 78 × 36 ft doubles court

const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const say = (n: number) => (n <= 10 ? words[n] : n.toLocaleString("en-US"));

/** A picture you can hold in your head: "about four floor tiles". */
export function sqftInWords(sqft: number): string {
  if (sqft <= 0) return "nothing yet";
  if (sqft < 0.75) return "part of a floor tile";
  if (sqft < 40) {
    const n = Math.round(sqft / FLOOR_TILE);
    return `about ${say(n)} floor tile${n === 1 ? "" : "s"}`;
  }
  if (sqft < TENNIS_COURT) {
    const n = Math.max(1, Math.round(sqft / PARKING_SPACE));
    return `about ${say(n)} parking space${n === 1 ? "" : "s"}`;
  }
  const courts = Math.round((sqft / TENNIS_COURT) * 10) / 10;
  return `about ${courts} tennis court${courts === 1 ? "" : "s"}`;
}

/** Share of a goal, clamped to 0–1. */
export function progress(value: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(1, value / goal));
}
