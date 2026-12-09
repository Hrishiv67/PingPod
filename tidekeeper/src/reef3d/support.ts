/**
 * Whether this device gets the live reef, a still one, or the painted poster. Kept free of
 * three.js so the page can decide before the 3D code loads.
 */
export type SceneMode = "live" | "still" | "poster";

let known: SceneMode | null = null;

/**
 * Asked once per page: the answer is kept, and the test context is given back at once
 * (browsers allow only so many, and each studio frame would otherwise hold a spare).
 */
export function sceneMode(): SceneMode {
  known ??= probe();
  return known;
}

function probe(): SceneMode {
  if (typeof window === "undefined") return "poster";
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return "poster";
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "poster";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    return "poster";
  }
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "still" : "live";
}
