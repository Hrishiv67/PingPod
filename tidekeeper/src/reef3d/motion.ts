/**
 * Motion maths shared by the reef, free of three.js so tests and the page can use it.
 *
 * advanceScroll comes from the Truck Tire Pros stage: the drawn progress chases the
 * scroll position with a critically damped spring whose speed and acceleration are
 * capped, so a hard flick can never rush the dive and nothing overshoots.
 */
export type ScrollMotion = { value: number; velocity: number };
export const MAX_SCROLL_SPEED = 0.16;
export const MAX_SCROLL_ACCELERATION = 0.65;
const clampAbs = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x));

export function advanceScroll(motion: ScrollMotion, target: number, elapsed: number, maxSpeed = MAX_SCROLL_SPEED): ScrollMotion {
  let value = motion.value, velocity = motion.velocity;
  let remaining = Math.min(0.1, Math.max(0, elapsed));
  while (remaining > 1e-9) {
    const dt = Math.min(1 / 120, remaining);
    const error = target - value;
    const acceleration = clampAbs(36 * error - 12 * velocity, MAX_SCROLL_ACCELERATION * (maxSpeed / MAX_SCROLL_SPEED));
    velocity = clampAbs(velocity + acceleration * dt, maxSpeed);
    const next = value + velocity * dt;
    if (error * (target - next) <= 0 && error * velocity > 0) {
      value = target;
      velocity = 0;
    } else {
      value = Math.max(0, Math.min(1, next));
      if (value !== next) velocity = 0;
    }
    remaining -= dt;
  }
  if (Math.abs(target - value) < 1e-5 && Math.abs(velocity) < 1e-4) return { value: target, velocity: 0 };
  return { value, velocity };
}

/** A critically damped follower for any number, frame-rate independent. */
export function damp(current: number, target: number, lambda: number, dt: number) {
  return target + (current - target) * Math.exp(-lambda * dt);
}

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (t: number) => t * t * (3 - 2 * t);
export const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Local 0..1 inside [a, b]. */
export const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
/** 0 to 1 over [a, b], eased in and out. */
export const ramp = (t: number, a: number, b: number) => smootherstep(span(t, a, b));

/** Seeded random numbers (mulberry32), so every build of the reef is identical. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Rand = ReturnType<typeof rng>;
export const range = (r: Rand, a: number, b: number) => a + (b - a) * r();
