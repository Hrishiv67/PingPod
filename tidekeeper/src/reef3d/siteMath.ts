/**
 * The restoration site's numbers, free of three.js so screens and tests can use them:
 * how many spots it has, which one is No. 0212's, and how grown a spot is as the year
 * fills it.
 */
import { clamp01 } from "./motion.ts";

/** planting spots on the site (one coral each; the same cap as the nursery's uniforms) */
export const SITE_SPOTS = 128;
/** No. 0212's coral, planted in August, is this spot. */
export const MARLEY_SPOT = 38;
/** plantings it takes a fragment to grow into a full colony */
const TO_FULL = 40;

/** How many spots are planted when the year is `fill` (0 to 1) of the way to its goal. */
export const plantedSpots = (fill: number) => clamp01(fill) * SITE_SPOTS;

/** How grown spot i is once n spots (fractional, for smooth filling) are planted. */
export function spotGrowth(i: number, n: number) {
  const age = n - i;
  if (age <= 0) return 0;
  return Math.min(1, 0.3 * clamp01(age) + 0.7 * clamp01((age - 1) / TO_FULL));
}

/** The spot a planted guest's coral stands on: 0212's own, otherwise one among those planted. */
export function spotFor(tag: number, fill: number, marleyTag = 212) {
  if (tag === marleyTag) return MARLEY_SPOT;
  const n = Math.max(1, Math.floor(plantedSpots(fill)));
  return (tag * 37) % n;
}
