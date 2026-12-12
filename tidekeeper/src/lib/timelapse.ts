/**
 * The year on the restoration site in a few seconds: January's bare rubble to the
 * thicket it is now. The reef reads `progress` every frame; screens read `p` (a few times
 * a second) for their caption.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { formatMonth } from "./clock.ts";

export const TIMELAPSE_MS = 11_000;
/** how long the finished picture holds before the screen hands the reef back */
const HOLD_MS = 2_500;

const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));

export function useTimelapse(onDone?: () => void) {
  const progress = useRef({ current: 0 });
  const [p, setP] = useState<number | null>(null);
  const raf = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    setP(null);
  }, []);

  const start = useCallback(() => {
    cancelAnimationFrame(raf.current);
    const t0 = performance.now();
    let last = -1;
    progress.current.current = 0;
    setP(0);
    const tick = () => {
      const el = performance.now() - t0;
      const v = ease(el / TIMELAPSE_MS);
      progress.current.current = v;
      // the caption only needs a few updates a second
      const q = Math.round(v * 60) / 60;
      if (q !== last) {
        last = q;
        setP(q);
      }
      if (el < TIMELAPSE_MS + HOLD_MS) raf.current = requestAnimationFrame(tick);
      else {
        raf.current = 0;
        setP(null);
        done.current?.();
      }
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return { progress: progress.current, p, running: p !== null, start, stop };
}

/** Where the timelapse is in the year: the month, and how many corals are planted by then. */
export function lapseCaption(p: number, now: number, planted: number) {
  const jan = new Date(new Date(now).getFullYear(), 0, 1).getTime();
  return { month: formatMonth(jan + (now - jan) * p).replace(/ \d{4}$/, ""), planted: Math.round(planted * p) };
}
