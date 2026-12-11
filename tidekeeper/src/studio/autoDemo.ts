/**
 * Auto demo: taps the phone for the presenter on the demo steps (12–16), timed to the
 * spoken line at the planned pace, so they can just talk. Each tap waits for its button
 * to be on screen; if one never shows up, it stops quietly and the presenter can tap on.
 */
import { saidAt } from "./beats.ts";

const PACE = 155;
const sleep = (ms: number, s: AbortSignal) =>
  new Promise<void>((ok, no) => {
    const t = window.setTimeout(ok, ms);
    s.addEventListener("abort", () => (window.clearTimeout(t), no(new Error("aborted"))), { once: true });
  });

type Find = string | RegExp;
type Run = (f: () => HTMLIFrameElement | null, say: string, s: AbortSignal, coral: string, t0: number) => Promise<void>;
const name = (el: Element) => ((el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim());
const matches = (el: Element, f: Find) => (typeof f === "string" ? name(el).toLowerCase() === f.toLowerCase() : f.test(name(el)));
const shown = (el: Element) => el.getClientRects().length > 0 && !(el as HTMLButtonElement).disabled;

function all(frame: HTMLIFrameElement | null, f: Find, sel = 'button, a, [role="button"], [role="radio"]'): HTMLElement[] {
  const doc = frame?.contentDocument;
  if (!doc) return [];
  return [...doc.querySelectorAll<HTMLElement>(sel)].filter((el) => shown(el) && matches(el, f));
}

async function waitFor(frame: () => HTMLIFrameElement | null, f: Find, s: AbortSignal, ms = 25000, sel?: string) {
  const end = performance.now() + ms;
  for (;;) {
    const hit = all(frame(), f, sel);
    if (hit.length) return hit;
    if (performance.now() > end) throw new Error(`auto demo: no "${f}"`);
    await sleep(150, s);
  }
}

async function tap(frame: () => HTMLIFrameElement | null, f: Find, s: AbortSignal, which: "first" | "last" = "first") {
  const hit = await waitFor(frame, f, s);
  (which === "first" ? hit[0] : hit[hit.length - 1]).click();
}

/** wait until a phrase of the line has been said (at the planned pace), counted from the step's start */
const until = async (t0: number, say: string, phrase: string, s: AbortSignal, extra = 0) => {
  const at = saidAt(say, phrase, PACE);
  const ms = (at ?? 0) * 1000 + extra - (performance.now() - t0);
  if (ms > 0) await sleep(ms, s);
};

function type(frame: HTMLIFrameElement | null, placeholder: string, value: string) {
  const win = frame?.contentWindow as (Window & typeof globalThis) | null;
  const input = frame?.contentDocument?.querySelector<HTMLInputElement>(`input[placeholder="${placeholder}"]`);
  if (!win || !input) return;
  Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new win.Event("input", { bubbles: true }));
}

const STEPS: Record<string, Run> = {
  async checkin(f, say, s, coral, t0) {
    await until(t0, say, "One scan", s);
    await tap(f, "Dive in", s);
    (await waitFor(f, "What is it?", s, 60000))[0].click();
    await sleep(1100, s);
    for (let k = 0; k < 8; k++) {
      if (all(f(), "Name your coral").length) break;
      await tap(f, "Next", s);
      await sleep(800, s);
    }
    await tap(f, "Name your coral", s);
    await until(t0, say, "I name it", s);
    for (let k = 0; k < 100 && !f()?.contentDocument?.querySelector('input[placeholder="Or type a name"]'); k++) await sleep(150, s);
    type(f(), "Or type a name", coral);
    await sleep(500, s);
    await tap(f, "Next", s);
    await until(t0, say, "pick how much", s);
    await tap(f, /^Some/, s);
    await sleep(600, s);
    const three = all(f(), "3", '[role="radio"]');
    if (three.length) three[0].click();
    await sleep(600, s);
    await tap(f, /^Start/, s);
  },
  async refill(f, say, s, _c, t0) {
    await until(t0, say, "I refill", s);
    await tap(f, "Scan", s);
    await sleep(700, s);
    await tap(f, /Open camera/, s);
  },
  async towels(f, say, s, _c, t0) {
    await until(t0, say, "I keep my towels", s);
    await tap(f, /Keep them/, s);
  },
  async host(f, say, s, _c, t0) {
    await until(t0, say, "I scan the host", s);
    await tap(f, /Scan card/, s);
    await sleep(700, s);
    await tap(f, /Open camera/, s);
  },
  async after(f, say, s, _c, t0) {
    await sleep(300, s);
    await tap(f, /My stay/, s);
    await sleep(1300, s);
    await tap(f, /^Check out/, s);
    await sleep(1300, s);
    await tap(f, /^Check out/, s, "last");
    await until(t0, say, "so from home", s, -800);
    await sleep(600, s);
    await tap(f, /^Follow/, s);
  },
};

export const AUTO_STEPS = new Set(Object.keys(STEPS));

/**
 * run a step's taps, timed from when the step began (t0); returns once done, or stops quietly
 * if a button never shows up or the take is reset. The studio queues these one after another,
 * so moving on before a slow phone has caught up never loses a tap.
 */
export async function autoDemo(id: string, frame: () => HTMLIFrameElement | null, say: string, signal: AbortSignal, t0: number, coral = "Mango") {
  const run = STEPS[id];
  if (!run || signal.aborted) return;
  try {
    await run(frame, say, signal, coral, t0);
  } catch (e) {
    if (!signal.aborted) console.warn(String(e));
  }
}
