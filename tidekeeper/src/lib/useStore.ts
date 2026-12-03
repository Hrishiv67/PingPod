import { useEffect, useState, useSyncExternalStore } from "react";
import { getSnapshot, resortNow, subscribe, turtleNight } from "./demo.ts";

/** The whole demo resort, live (re-renders on changes from this or any other tab). */
export function useStore() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Resort time that ticks (default every 20 s) and follows the staff demo clock. */
export function useNow(everyMs = 20_000): number {
  const { state } = useStore();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return resortNow(state);
}

/** Turtle-night theme on <html>, so the page background follows too. */
export function useNightTheme(): boolean {
  const { state } = useStore();
  const now = useNow();
  const night = turtleNight(state, now);
  useEffect(() => {
    document.documentElement.classList.toggle("night", night);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", night ? "#140e13" : "#f7f4ef");
  }, [night]);
  return night;
}
