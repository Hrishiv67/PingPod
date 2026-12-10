import { useEffect, useRef, useState, type RefObject } from "react";
import { BEATS, coversStage, photosOf, SHOWS, type Beat, type Layout } from "./beats.ts";
import type { FrameApi } from "./frame.ts";
import { PHOTOS } from "../lib/places.ts";
import { DEVICES, measure, preload, readTier, saveTier, studioPerf, TIERS, watchFrames, type Device } from "./perf.ts";

/**
 * "Check this computer", and the ready light.
 *
 * The check plays each layout for a few seconds, with the screens it shows awake, and
 * times every frame in this window (the frames share its main thread, so their work shows
 * here). It never runs a step's setup or moves the take on: the stage only borrows each
 * layout and gives it back. If it isn't smooth, it lowers the sharpness a step and checks
 * again, and every frame remembers the setting.
 */

export type Frames = Record<Device, HTMLIFrameElement | null>;

const STEP_MS = 4000;
/** smooth: at least this many frames a second on average, and few that run long */
const GOOD_FPS = 50;
const GOOD_LONG = 0.05;

/** a step that shows each layout, with its words: the cards over the lobby screen first */
const SAMPLES: Beat[] = (["card", "phone", "duo", "tv", "pip", "laptop"] as Layout[]).map(
  (l) => BEATS.find((b) => b.layout === l && (l !== "card" || b.card?.kind === "facts")) ?? BEATS.find((b) => b.layout === l)!,
);

const frameApi = (f: HTMLIFrameElement | null) => (f?.contentWindow as unknown as { __tkFrame?: FrameApi } | null)?.__tkFrame ?? null;

/** wake the screens a beat shows, and put the others to sleep (as the studio does for each step) */
function wakeFor(frames: Frames, b: Beat) {
  const show = SHOWS[b.layout];
  frameApi(frames.phone)?.sleep(!show.phone);
  frameApi(frames.tv)?.sleep(!(show.tv && !coversStage(b)));
}

/** tell every frame the sharpness to draw at */
export function postTier(frames: Frames, cap: number) {
  for (const d of DEVICES) frames[d]?.contentWindow?.postMessage({ tk: "quality", cap }, window.location.origin);
}

type Result = { tone: "good" | "fair" | "poor"; line: string };

export function Check({ frames, beat, onShow, disabled }: { frames: RefObject<Frames>; beat: Beat; onShow: (b: Beat | null) => void; disabled: boolean }) {
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const now = useRef(beat);
  now.current = beat;
  const running = step > 0;

  const pass = async (round: number) => {
    let count = 0, secs = 0, long = 0;
    for (let n = 0; n < SAMPLES.length; n++) {
      setStep(round * SAMPLES.length + n + 1);
      onShow(SAMPLES[n]);
      wakeFor(frames.current, SAMPLES[n]);
      const m = await measure(STEP_MS);
      count += m.frames;
      secs += m.secs;
      long += m.long;
    }
    const fps = secs ? count / secs : 0;
    const share = count ? long / count : 1;
    return { fps, share, good: fps >= GOOD_FPS && share < GOOD_LONG };
  };

  const run = async () => {
    setResult(null);
    const was = readTier();
    // a fresh look each time: start sharp, and step down only if this computer needs it
    let tier = TIERS[0];
    const setTier = (v: number) => {
      tier = v;
      saveTier(v);
      postTier(frames.current, v);
    };
    setTier(tier);
    try {
      let r = await pass(0);
      const lower = () => TIERS[TIERS.indexOf(tier) + 1];
      if (!r.good && lower()) {
        setTier(lower());
        r = await pass(1);
        if (r.good) setResult({ tone: "fair", line: `Smooth at ${pct(tier)} sharpness (${Math.round(r.fps)} fps)` });
        else {
          if (lower()) setTier(lower());
          setResult({ tone: "poor", line: `Choppy (${Math.round(r.fps)} fps, ${pct(r.share)} slow frames): sharpness now ${pct(tier)}. Close other apps and plug in.` });
        }
      } else if (r.good) setResult({ tone: "good", line: `Smooth (${Math.round(r.fps)} fps)` });
      else setResult({ tone: "poor", line: `Choppy (${Math.round(r.fps)} fps) at the lowest sharpness. Close other apps and plug in.` });
    } catch {
      setTier(was);
      setResult({ tone: "poor", line: "The check didn't finish." });
    } finally {
      onShow(null);
      wakeFor(frames.current, now.current);
      setStep(0);
    }
  };

  return (
    <>
      <button type="button" className="st-btn is-quiet" onClick={() => void run()} disabled={disabled || running} title="Plays each layout for a few seconds and sets the sharpness this computer can keep smooth">
        {running ? `Checking ${((step - 1) % SAMPLES.length) + 1} of ${SAMPLES.length}…` : "Check this computer"}
      </button>
      {result && !running && <span className={`st-check is-${result.tone}`}>{result.line}</span>}
    </>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

// --- getting ready ---------------------------------------------------------------------------

const FONTS = ["400 1em Marcellus", "300 1em 'Nunito Sans'", "400 1em 'Nunito Sans'", "600 1em 'Nunito Sans'", "700 1em 'Nunito Sans'"];
/** the slides' pictures */
const PICTURES = ["/icon.svg", ...new Set([...BEATS.flatMap((b) => photosOf(b).map((p) => PHOTOS[p].src)), "/photos/nursery.jpg", "/photos/reefscreen.jpg"])];

const loadFonts = (doc: Document) => Promise.all(FONTS.map((f) => doc.fonts.load(f).catch(() => []))).then(() => doc.fonts.ready);

/**
 * The counters, the long-frame watch, and the ready light: Record waits until the lobby
 * and phone reefs have each drawn, the type has loaded (here and in every frame), and the
 * slides' photos are decoded, so the first seconds of a take don't stutter or swap fonts.
 */
export function useReady(frames: RefObject<Frames>) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const perf = studioPerf()!;
    const unwatch = watchFrames(perf);
    let photos = false, fonts = false;
    void preload(PICTURES).then(() => (photos = true));
    void loadFonts(document).then(() => (fonts = true));
    const asked = new WeakSet<Document>();
    const id = window.setInterval(() => {
      const f = frames.current;
      const docs = DEVICES.map((d) => f[d]?.contentDocument ?? null);
      // each frame's type: ask for it once its page is there
      for (const doc of docs) {
        if (!doc || doc.readyState === "loading" || asked.has(doc)) continue;
        asked.add(doc);
        void loadFonts(doc);
      }
      const drawn = (d: Device) => !!(f[d]?.contentWindow as unknown as { __tkDrawn?: boolean } | null)?.__tkDrawn;
      const typed = docs.every((doc) => doc && asked.has(doc) && doc.fonts.status === "loaded");
      setReady(photos && fonts && typed && drawn("tv") && drawn("phone"));
    }, 400);
    return () => {
      unwatch();
      window.clearInterval(id);
    };
  }, [frames]);
  return ready;
}
