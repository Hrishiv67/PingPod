/**
 * Whether this device gets the live reef, a still one, or the painted poster. Kept free of
 * three.js so the page can decide before the 3D code loads.
 */
export type SceneMode = "live" | "still" | "poster";

export function sceneMode(): SceneMode {
  if (typeof window === "undefined") return "poster";
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return "poster";
  try {
    if (!document.createElement("canvas").getContext("webgl2")) return "poster";
  } catch {
    return "poster";
  }
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "still" : "live";
}
