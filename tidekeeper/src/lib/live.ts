import { useEffect, useState, useSyncExternalStore } from "react";
import { getSnapshot, nightOf, resortNow, runAutoApprove, subscribe } from "./store.ts";

/** The whole demo resort, live (re-renders on changes from this or any other tab). */
export function useResort() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Resort time that ticks (default every 20 s) and follows the demo clock. */
export function useNow(everyMs = 20_000): number {
  const { state } = useResort();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return resortNow(state);
}

/** How dark the reef is (0 to 1), and the page's night colours past dusk. */
export function useNight(): number {
  const { state } = useResort();
  useNow(30_000);
  const n = nightOf(state);
  const dark = n > 0.5;
  useEffect(() => {
    document.documentElement.classList.toggle("night", dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1622" : "#f7f4ef");
  }, [dark]);
  return n;
}

/** While a proof of yours is waiting, approve it once it's due (the demo's stand-in for the reef team). */
export function useAutoApprove(waiting: boolean) {
  useEffect(() => {
    if (!waiting) return;
    const id = window.setInterval(() => runAutoApprove(), 700);
    return () => window.clearInterval(id);
  }, [waiting]);
}
