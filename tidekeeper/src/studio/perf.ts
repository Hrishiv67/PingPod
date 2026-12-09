import type { Layout } from "./beats.ts";

/**
 * How hard the studio works, and how it keeps that steady through a take.
 *
 * - Where each screen sits in each layout lives here, not in the CSS, so the studio knows
 *   the largest a screen is ever drawn on this window and can tell its reef to draw just
 *   that many pixels, once, instead of a 1920×1080 reef shrunk to a third of its pixels.
 * - The quality tier ("Check this computer" lowers it on a slow machine) is kept in this
 *   browser, and every frame reads it when it starts.
 * - Counters on the studio's window (window.__tkPerf) show what a take cost: frame loads,
 *   reef frames drawn, canvas resizes and long frames.
 */

export type Device = "phone" | "laptop" | "tv";
export type Spot = { x: number; y: number; s: number };

/** the screens' places, by layout: a screen sits in a layout only if it shows there */
export const SPOTS: Record<Device, Partial<Record<Layout, Spot>>> = {
  phone: {
    phone: { x: 400, y: 56, s: 1.11 },
    duo: { x: 110, y: 91, s: 1.03 },
    pip: { x: 1540, y: 196, s: 0.76 },
  },
  laptop: {
    duo: { x: 630, y: 140, s: 0.92 },
    laptop: { x: 302, y: 64, s: 1 },
  },
  tv: {
    card: { x: 0, y: 0, s: 1 },
    tv: { x: 0, y: 0, s: 1 },
    pip: { x: 0, y: 0, s: 1 },
  },
};

export const DEVICES: Device[] = ["phone", "laptop", "tv"];

/** the largest a screen is drawn on the stage, in any layout */
export const biggest = (d: Device) => Math.max(...Object.values(SPOTS[d]).map((p) => p.s));

const first = (d: Device) => Object.keys(SPOTS[d])[0] as Layout;
const spotOf = (d: Device, at: Layout) => SPOTS[d][at] ?? SPOTS[d][first(d)]!;
export const transformOf = (d: Device, at: Layout) => {
  const p = spotOf(d, at);
  return `translate(${p.x}px, ${p.y}px) scale(${p.s})`;
};

/**
 * Where each screen stands for a layout. A screen that leaves fades out where it is; one
 * that arrives jumps to its place while it's invisible (`jump`), then fades in; one that
 * stays glides to its new place.
 */
export type Placing = { layout: Layout; on: Record<Device, boolean>; at: Record<Device, Layout>; jump: Record<Device, boolean> };

export function place(layout: Layout, prev: Placing | null): Placing {
  const on = {} as Placing["on"], at = {} as Placing["at"], jump = {} as Placing["jump"];
  for (const d of DEVICES) {
    on[d] = layout in SPOTS[d];
    at[d] = on[d] ? layout : (prev?.at[d] ?? first(d));
    jump[d] = on[d] && !prev?.on[d];
  }
  return { layout, on, at, jump };
}

type ScaleWindow = Window & { __tkScale?: Partial<Record<Device, number>> };

/**
 * The studio says how big each screen is drawn (the stage's fit times the screen's
 * biggest place), so a frame's reef can read it the moment it starts, before any
 * message could reach it.
 */
export function publishScale(fit: number) {
  const scale = {} as Record<Device, number>;
  for (const d of DEVICES) scale[d] = fit * biggest(d);
  (window as ScaleWindow).__tkScale = scale;
  return scale;
}
export function parentScale(d: Device): number | null {
  try {
    return window.parent !== window ? ((window.parent as ScaleWindow).__tkScale?.[d] ?? null) : null;
  } catch {
    return null;
  }
}

// --- the quality tier ----------------------------------------------------------------------

export const QUALITY_KEY = "tk-studio-quality";
/** sharpness steps: the share of the on-screen resolution each reef draws */
export const TIERS = [1, 0.85, 0.7];

export function readTier(): number {
  try {
    const v = Number(localStorage.getItem(QUALITY_KEY));
    return TIERS.includes(v) ? v : 1;
  } catch {
    return 1;
  }
}
/** whether "Check this computer" has set the tier here */
export function tierChecked() {
  try {
    return localStorage.getItem(QUALITY_KEY) !== null;
  } catch {
    return false;
  }
}
export function saveTier(v: number) {
  try {
    localStorage.setItem(QUALITY_KEY, String(v));
  } catch {
    // private mode: it still applies to this visit
  }
  const p = studioPerf();
  if (p) p.tier = v;
}

// --- the counters ------------------------------------------------------------------------------

export type Perf = {
  loads: Record<Device, number>;
  /** reef frames drawn by each screen's animation loop */
  frames: { phone: number; tv: number };
  /** canvas size changes after the first that the studio didn't ask for */
  resizes: { phone: number; tv: number };
  /** frames in this window that took over 25 ms */
  longFrames: number;
  tier: number;
};
type PerfWindow = Window & { __tkPerf?: Perf };

/** the counters, made on the studio's own window */
export function studioPerf(): Perf | null {
  if (typeof window === "undefined") return null;
  const w = window as PerfWindow;
  w.__tkPerf ??= { loads: { phone: 0, laptop: 0, tv: 0 }, frames: { phone: 0, tv: 0 }, resizes: { phone: 0, tv: 0 }, longFrames: 0, tier: readTier() };
  return w.__tkPerf;
}

/** inside a frame: the studio's counters (same origin), if there is a studio */
export function parentPerf(): Perf | null {
  try {
    return window.parent !== window ? ((window.parent as PerfWindow).__tkPerf ?? null) : null;
  } catch {
    return null;
  }
}

/** a long frame is one that misses 40 a second */
export const LONG_MS = 25;

/**
 * Count this window's long frames for as long as the studio is open. The frames share
 * this window's main thread, so a slow reef shows up here too.
 */
export function watchFrames(perf: Perf) {
  let last = 0, raf = 0;
  const tick = (now: number) => {
    const ms = now - last;
    // a gap of over a second is the tab in the background, not a slow frame
    if (last && ms > LONG_MS && ms < 1000) perf.longFrames++;
    last = now;
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/** Frame times over `ms`, measured in this window: the average rate and the share of long frames. */
export function measure(ms: number): Promise<{ frames: number; secs: number; long: number }> {
  return new Promise((done) => {
    let start = 0, last = 0, frames = 0, long = 0;
    const tick = (now: number) => {
      if (!start) start = last = now;
      else {
        frames++;
        if (now - last > LONG_MS) long++;
        last = now;
      }
      if (now - start < ms) requestAnimationFrame(tick);
      else done({ frames, secs: (last - start) / 1000, long });
    };
    requestAnimationFrame(tick);
  });
}

// --- what a take needs loaded before it starts -----------------------------------------------

const kept: HTMLImageElement[] = [];

/** Fetch and decode pictures now, so a slide never waits on one. */
export function preload(srcs: string[]) {
  return Promise.all(
    srcs.map((src) => {
      const img = new Image();
      img.src = src;
      kept.push(img);
      return img.decode().catch(() => undefined);
    }),
  );
}
