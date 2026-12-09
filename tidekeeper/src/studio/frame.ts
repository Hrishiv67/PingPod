import { navigate } from "../lib/router.tsx";

/**
 * Runs inside each of the studio's frames (the phone, the laptop, the lobby screen).
 *
 * - A touch dot follows the pointer and ripples on a click: screen recording leaves the
 *   mouse pointer out, so this is what shows the viewer where you tapped.
 * - The studio's keys (next and back) still work while a frame has the focus.
 * - The studio can send a frame to a page, and put its reef to sleep while it's out of
 *   shot, so only the screens in view spend time drawing.
 */
export function startFrame(kind: "phone" | "laptop" | "tv") {
  const dot = document.createElement("div");
  dot.className = `touch-dot is-${kind}`;
  dot.setAttribute("aria-hidden", "true");
  document.body.appendChild(dot);

  let shown = false;
  const place = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    if (!shown) {
      shown = true;
      dot.classList.add("is-on");
    }
  };
  window.addEventListener("pointermove", place, { passive: true });
  window.addEventListener("pointerdown", (e) => {
    place(e);
    if (e.pointerType !== "mouse") return;
    dot.classList.add("is-down");
    const ring = document.createElement("div");
    ring.className = `touch-ring is-${kind}`;
    ring.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    document.body.appendChild(ring);
    window.setTimeout(() => ring.remove(), 650);
  });
  window.addEventListener("pointerup", () => dot.classList.remove("is-down"));
  document.documentElement.addEventListener("pointerleave", () => {
    shown = false;
    dot.classList.remove("is-on", "is-down");
  });

  window.addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (STUDIO_KEYS.has(e.key)) e.preventDefault();
    else if (!CUE_KEYS.has(e.key.toLowerCase())) return;
    window.parent.postMessage({ tk: "key", key: e.key, shift: e.shiftKey }, window.location.origin);
  });

  (window as unknown as { __tkFrame?: FrameApi }).__tkFrame = {
    go: (to) => navigate(to),
    sleep: (on) => {
      asleep = on;
      if (kind === "laptop") return;
      // the reef may still be building: it goes to sleep as soon as it's ready
      void import("../reef3d/engine.ts").then((m) => m.loadEngine()).then((e) => e.sleep(asleep));
    },
  };
}

let asleep = false;

/** keys that belong to the studio, wherever the focus is */
export const STUDIO_KEYS = new Set(["ArrowRight", "ArrowLeft", "PageDown", "PageUp"]);
/** the steps' cue keys (see beats.ts) */
const CUE_KEYS = new Set(["g", "r", "l"]);

export type FrameApi = { go: (to: string) => void; sleep: (on: boolean) => void };
