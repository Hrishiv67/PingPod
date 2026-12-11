import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "../styles/studio.css";
import { BEATS, beatSecs, coversStage, LIVE_URL, planStarts, saidAt, SECTIONS, SHOWS, spoken, tourStops, type Beat, type Card, type Icon } from "./beats.ts";
import { canRecord, clock, megabytes, Recorder, type Take } from "./recorder.ts";
import { STUDIO_KEYS, type FrameApi } from "./frame.ts";
import { TakeLog, TILL, towelsCounted } from "./take.ts";
import { studioGuestTill, studioPrepare, studioRayNow, studioRayReady, weekTotal, resortNow } from "../lib/store.ts";
import { unlocksFor } from "../lib/actions.ts";
import { PHOTOS } from "../lib/places.ts";
import { MAP } from "./mapData.ts";
import { useResort } from "../lib/live.ts";
import { useQr } from "../lib/hooks.ts";
import { ROOMCARD } from "../card/words.ts";
import type { ReefShot, TourStop } from "../reef3d/shot.ts";
import { DEVICES, place, publishScale, studioPerf, transformOf } from "./perf.ts";
import { Check, useReady } from "./Check.tsx";
import { AUTO_STEPS, autoDemo } from "./autoDemo.ts";

/**
 * The studio: film the whole demo on one computer.
 *
 * One 1920×1080 stage holds the guest's phone, the reef team's laptop and the lobby
 * screen, each a real copy of the app in its own frame, all sharing one resort. You step
 * through the script with the arrow keys (or a presentation clicker); each step moves the
 * screens into place, shows its slide, and sets up what's about to happen. The line to say
 * sits top and centre, right under the webcam, so you read it looking at the camera. Record
 * straight from here: the video is just the stage, never the script.
 */

const BEAT_KEY = "tk-studio-beat";
const NAME_KEY = "tk-studio-name";
const AUTO_KEY = "tk-studio-auto";
const SIZE_KEY = "tk-studio-size";
/** reading pace: an enthusiastic presenter, a little quicker than conversation */
const WPM = 175;
/** slides reveal at a brisk talking pace, so a line is never late if you speak fast (early is fine) */
const REVEAL_WPM = 180;
/** inputs that don't take typing, so the step keys still work while they have focus */
const NOT_TYPING = new Set(["checkbox", "radio", "button", "range", "submit", "reset"]);
const W = 1920;
const H = 1080;
/** where the plan has each step start, and the whole take */
const STARTS = planStarts(WPM);
const TOTAL = STARTS[STARTS.length - 1] + beatSecs(BEATS[BEATS.length - 1], WPM);
/** the clock turns amber this far behind, and warns if the take is heading past this */
const LATE = 4;
const WARN_AT = 295;

type LobbyApi = {
  shot: (s: ReefShot | null) => void;
  clean: (on: boolean) => void;
  lapse: () => void;
  stopLapse: () => void;
  /** the lobby gives this stay's coral its moment when it grows (null: none) */
  watch: (stayId: string | null) => void;
  tour: (stops: TourStop[] | null) => void;
  touch: (on: boolean) => void;
};
type StaffApi = { tab: (t: NonNullable<Beat["laptop"]>) => void };
type Frames = { phone: HTMLIFrameElement | null; laptop: HTMLIFrameElement | null; tv: HTMLIFrameElement | null };

/** a frame's controls, once its page has loaded them */
async function frameApi<T>(f: HTMLIFrameElement | null, key: "__tk" | "__tkFrame", wait = 15_000): Promise<T | null> {
  const until = performance.now() + wait;
  while (performance.now() < until) {
    const api = (f?.contentWindow as unknown as Record<string, T> | null)?.[key];
    if (api) return api;
    await new Promise((r) => setTimeout(r, 120));
  }
  return null;
}

const firstOpen = () => {
  try {
    return sessionStorage.getItem(BEAT_KEY) === null;
  } catch {
    return true;
  }
};

export function Studio() {
  // a fresh resort the first time the studio opens in this tab (a reload keeps the take)
  const [frameKey, setFrameKey] = useState(() => {
    if (firstOpen()) studioPrepare();
    return 0;
  });
  const [i, setI] = useState(() => Math.min(BEATS.length - 1, Math.max(0, Number(sessionStorage.getItem(BEAT_KEY) ?? 0) || 0)));
  const beat = BEATS[i];
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const [help, setHelp] = useState(firstOpen);
  // the script's text size
  const [size, setSize] = useState(() => Number(localStorage.getItem(SIZE_KEY)) || 1);
  // the auto demo taps the phone for you on the demo steps, in time with your lines
  const [auto, setAuto] = useState(() => localStorage.getItem(AUTO_KEY) !== "0");

  const frames = useRef<Frames>({ phone: null, laptop: null, tv: null });
  /** the studio guest's coral (its tag), for the reef tour */
  const mineTag = useRef<number | null>(null);
  /** the studio guest's stay, so the lobby can show their coral growing */
  const meRef = useRef<string | null>(null);
  const beatRef = useRef(beat);
  beatRef.current = beat;

  useEffect(() => sessionStorage.setItem(BEAT_KEY, String(i)), [i]);
  useEffect(() => localStorage.setItem(NAME_KEY, name), [name]);
  useEffect(() => localStorage.setItem(SIZE_KEY, String(size)), [size]);
  useEffect(() => localStorage.setItem(AUTO_KEY, auto ? "1" : "0"), [auto]);

  // arriving on a demo step queues its taps, once a take; going back (or a fresh guest) cancels what's queued
  const autoRan = useRef(new Set<string>());
  const autoQueue = useRef<{ ac: AbortController; chain: Promise<void>; at: number }>({ ac: new AbortController(), chain: Promise.resolve(), at: i });
  useEffect(() => {
    const q = autoQueue.current;
    if (i < q.at || i === 0 || beat.setup === "prepare") {
      q.ac.abort();
      q.ac = new AbortController();
      q.chain = Promise.resolve();
      autoRan.current.clear();
    }
    q.at = i;
    if (!auto || !AUTO_STEPS.has(beat.id) || autoRan.current.has(beat.id)) return;
    autoRan.current.add(beat.id);
    const { id, say } = beat;
    const t0 = performance.now();
    const signal = q.ac.signal;
    q.chain = q.chain.then(() => autoDemo(id, () => frames.current.phone, say, signal, t0));
  }, [i, auto]);

  // --- the screens follow the beat ---------------------------------------------------
  // a reef going out of shot keeps moving while it fades (a screen leaving, a photo coming
  // in over it), and sleeps once it's covered; one coming back wakes at once
  const naps = useRef<Partial<Record<keyof Frames, number>>>({});
  const sleep = useCallback((d: "phone" | "tv", on: boolean) => {
    window.clearTimeout(naps.current[d]);
    const go = () => void frameApi<FrameApi>(frames.current[d], "__tkFrame").then((a) => a?.sleep(on));
    if (on) naps.current[d] = window.setTimeout(go, FADED_MS);
    else go();
  }, []);
  const apply = useCallback(async (which: keyof Frames | "all" = "all") => {
    const b = beatRef.current;
    const show = SHOWS[b.layout];
    // a screen the next step shows stays awake while it's out of shot, so it never wakes
    // (and hitches) on camera; under a full-screen photo the lobby keeps its last shot
    const next = BEATS[BEATS.indexOf(b) + 1];
    const wanted = (d: "phone" | "tv") => show[d] || (!!next && SHOWS[next.layout][d]);
    const tvOn = show.tv && !coversStage(b);
    const f = frames.current;
    if (which === "all" || which === "phone") sleep("phone", !wanted("phone"));
    if (which === "all" || which === "tv") {
      // the phone sits over the lobby's corner in the corner layout: the lobby makes room
      f.tv?.contentDocument?.documentElement?.classList.toggle("is-pip", b.layout === "pip");
      sleep("tv", !wanted("tv"));
      // over the lobby, the guest's own coral gets its moment there as it grows
      if (show.tv) void frameApi<LobbyApi>(f.tv, "__tk").then((a) => a?.watch(b.layout === "pip" ? meRef.current : null));
      if (tvOn)
        void frameApi<LobbyApi>(f.tv, "__tk").then((a) => {
          a?.shot(b.tv ?? null);
          a?.clean(!!b.clean);
          // the reef tour: the camera goes from one thing to the next, and the mouse can explore
          a?.touch(!!b.tour);
          if (b.tour) a?.tour(tourStops(b.tour, mineTag.current));
          // a slide never sits on a year that's still building (stepping back, or going fast)
          if (b.card) a?.stopLapse();
        });
    }
    if ((which === "all" || which === "laptop") && b.laptop) {
      const tab = b.laptop;
      void frameApi<StaffApi>(f.laptop, "__tk").then((a) => a?.tab(tab));
    }
    if ((which === "all" || which === "phone") && b.phone) {
      const to = b.phone;
      void frameApi<FrameApi>(f.phone, "__tkFrame").then((a) => a?.go(to));
    }
  }, [sleep]);
  useEffect(() => void apply(), [i, apply]);

  // what this take has set up already: each step's setup runs once a take (see take.ts)
  const [done] = useState(() => new TakeLog());

  // the lionfish at the till, once a take
  const tillOnce = useCallback(() => {
    if (done.claim(TILL)) studioGuestTill();
  }, []);
  // ...3 s after the guest's towels are counted on that step, or on T, whichever comes first
  const { state: resort, me } = useResort();
  const myStay = resort.stays.find((s) => s.id === me);
  mineTag.current = myStay?.tag ?? null;
  const coralName = myStay?.coralName || "Mango";
  meRef.current = me;
  const towels = beat.cue?.kind === "till" && towelsCounted(resort.logs, me);
  useEffect(() => {
    if (!towels) return;
    const t = window.setTimeout(tillOnce, 3000);
    return () => window.clearTimeout(t);
  }, [towels, tillOnce]);

  /** set a step up now (arriving runs it once a take; "Redo this step" runs it again) */
  const setup = useCallback((b: Beat) => {
    if (!b.setup) return;
    done.claim(b.id);
    if (b.setup === "prepare") {
      studioPrepare();
      // a fresh guest: the steps after this one set up again, and the phone starts over in place
      done.forget([...BEATS.slice(BEATS.indexOf(b) + 1).map((x) => x.id), TILL]);
      void frameApi<FrameApi>(frames.current.phone, "__tkFrame").then((a) => a?.reset());
    } else if (b.setup === "ray") {
      // the week one short of the eagle ray, so the guest's Earth Lab card brings it back
      studioRayReady();
    } else if (b.setup === "lapse") {
      void frameApi<LobbyApi>(frames.current.tv, "__tk").then((a) => a?.lapse());
    }
  }, []);

  // moving forward sets the next step up, once a take; going back never undoes anything
  const iRef = useRef(i);
  iRef.current = i;
  const go = useCallback(
    (to: number) => {
      const n = Math.max(0, Math.min(BEATS.length - 1, to));
      if (n === iRef.current) return;
      // back at the first step: the next run through is a new take
      if (n === 0) done.clear();
      if (n > iRef.current && !done.has(BEATS[n].id)) setup(BEATS[n]);
      iRef.current = n;
      setI(n);
    },
    [setup],
  );

  const cue = useCallback(() => {
    const c = beatRef.current.cue;
    if (!c) return;
    if (c.kind === "till") tillOnce();
    else if (c.kind === "ray") studioRayNow();
    else if (c.kind === "lapse") void frameApi<LobbyApi>(frames.current.tv, "__tk").then((a) => a?.lapse());
  }, [tillOnce]);

  const startOver = () => {
    if (!window.confirm("Start over? This resets the phone, the laptop and the lobby to a fresh morning.")) return;
    studioPrepare();
    done.clear();
    iRef.current = 0;
    setI(0);
    setFrameKey((k) => k + 1);
  };

  // --- keys: here, or forwarded from a frame -------------------------------------------
  const key = useCallback(
    (k: string) => {
      if (k === "ArrowRight" || k === "PageDown") go(iRef.current + 1);
      else if (k === "ArrowLeft" || k === "PageUp") go(iRef.current - 1);
      else if (beatRef.current.cue && k.toLowerCase() === beatRef.current.cue.key) cue();
    },
    [go, cue],
  );
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      // typing your name keeps its keys (Enter or Esc hands them back); a ticked box doesn't
      const typing = t && (t.tagName === "TEXTAREA" || t.isContentEditable || (t instanceof HTMLInputElement && !NOT_TYPING.has(t.type)));
      if (typing) {
        if (e.key === "Enter" || e.key === "Escape") t.blur();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (STUDIO_KEYS.has(e.key) || e.key.length === 1) {
        if (STUDIO_KEYS.has(e.key)) e.preventDefault();
        key(e.key);
      }
    };
    const msg = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.tk === "key") key(String(e.data.key));
    };
    window.addEventListener("keydown", down);
    window.addEventListener("message", msg);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("message", msg);
    };
  }, [key]);

  // --- fit the stage to the window ------------------------------------------------------
  const room = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0.5);
  useLayoutEffect(() => {
    const el = room.current;
    if (!el) return;
    // the room's inner size: its padding keeps the stage clear of the script column
    const measure = () => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      return Math.min(w / W, h / H);
    };
    // before any frame has started: each reef reads these as it starts, so it draws the
    // right size from its first frame and has its counters to report to
    publishScale(measure());
    studioPerf();
    const ro = new ResizeObserver(() => setFit(measure()));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // each reef draws only the pixels its screen shows at its biggest on the stage; a window
  // resize tells the frames once it has settled, never in the middle of a drag
  useEffect(() => {
    const t = window.setTimeout(() => {
      const scale = publishScale(fit);
      for (const d of DEVICES) frames.current[d]?.contentWindow?.postMessage({ tk: "scale", value: scale[d] }, window.location.origin);
    }, 400);
    return () => window.clearTimeout(t);
  }, [fit]);
  const ready = useReady(frames);
  const loaded = (d: keyof Frames) => {
    studioPerf()!.loads[d]++;
    void apply(d);
  };

  // --- what the stage shows: the beat's layout, or one "Check this computer" borrows --------
  const [borrowed, setBorrowed] = useState<Beat | null>(null);
  const view = borrowed ?? beat;
  const [placing, setPlacing] = useState(() => place(view.layout, null));
  if (placing.layout !== view.layout) setPlacing(place(view.layout, placing));
  const device = (d: keyof Frames) => `st-device st-${d}${placing.on[d] ? " is-on" : ""}${placing.jump[d] ? " is-jump" : ""}`;
  const lowers = useLeaving(view.lower ? `${view.layout}|${view.lower}` : null, view, false);

  // --- recording ------------------------------------------------------------------------
  const stage = useRef<HTMLDivElement>(null);
  const recorder = useRef<Recorder | null>(null);
  const [rec, setRec] = useState<"idle" | "arming" | "count" | "on" | "paused" | "saving">("idle");
  const [count, setCount] = useState(0);
  const [secs, setSecs] = useState(0);
  const [takes, setTakes] = useState<Take[]>([]);
  const [watch, setWatch] = useState<Take | null>(null);
  const [mic, setMic] = useState(true);
  const [note, setNote] = useState("");
  const [cam, setCam] = useState(false);

  useEffect(() => {
    if (rec !== "on" && rec !== "paused") return;
    const id = window.setInterval(() => setSecs(recorder.current?.secs ?? 0), 250);
    return () => window.clearInterval(id);
  }, [rec]);

  const made = useRef(0);
  const stop = useCallback(async () => {
    const r = recorder.current;
    if (!r) return;
    // once: the Stop button, the browser's own "Stop sharing" and an error can all land together
    recorder.current = null;
    setRec("saving");
    let take: Take | null = null;
    try {
      take = await r.stop(++made.current);
    } catch {
      r.release();
    }
    setRec("idle");
    if (take) {
      const t = take;
      setTakes((all) => [...all, t]);
      setWatch(t);
    }
  }, []);

  /** a take is a few hundred MB: let it go once it's downloaded (never by itself) */
  const drop = (t: Take) => {
    if (!window.confirm(`Delete ${t.name}? Download it first if you want to keep it.`)) return;
    URL.revokeObjectURL(t.url);
    setTakes((all) => all.filter((x) => x.url !== t.url));
    setWatch((w) => (w?.url === t.url ? null : w));
  };

  const record = async () => {
    if (!stage.current) return;
    const r = new Recorder();
    r.onEnded = () => void stop();
    // a recording that breaks stops, and keeps what it caught
    r.onError = () => {
      setNote("The recording hit a problem and stopped. What it caught is kept below.");
      void stop();
    };
    setNote("");
    setRec("arming");
    try {
      await r.arm(stage.current, { mic, tabSound: false });
    } catch {
      r.release();
      setRec("idle");
      setNote("Recording didn't start. Pick “This tab” when the browser asks what to share.");
      return;
    }
    recorder.current = r;
    if (r.fit === "tab") setNote("This browser records the whole tab. For just the stage, use Chrome or Edge.");
    else if (mic && !r.micOn) setNote("The microphone didn't open, so this take has no voice.");
    for (let n = 3; n > 0; n--) {
      // sharing stopped during the countdown: nothing to start
      if (recorder.current !== r) return;
      setCount(n);
      setRec("count");
      await new Promise((ok) => setTimeout(ok, 900));
    }
    setCount(0);
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    if (recorder.current !== r) return;
    try {
      r.start();
    } catch {
      recorder.current = null;
      r.release();
      setRec("idle");
      setNote("Recording didn't start. Press Record to try again.");
      return;
    }
    setSecs(0);
    setRec("on");
  };

  const pause = () => {
    const r = recorder.current;
    if (!r) return;
    if (rec === "on") {
      r.pause();
      setRec("paused");
    } else if (rec === "paused") {
      r.resume();
      setRec("on");
    }
  };

  // don't lose a take by closing the tab
  useEffect(() => {
    if (!takes.length && rec === "idle") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [takes.length, rec]);

  // --- the presenter's camera, in the corner of the stage ---------------------------------
  const camVideo = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!cam) return;
    let stream: MediaStream | null = null;
    // sharp enough for the big shot at the start and the end (and no more: decoding shares the main thread)
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 }, facingMode: "user" }, audio: false })
      .then((s) => {
        stream = s;
        if (camVideo.current) {
          camVideo.current.srcObject = s;
          void camVideo.current.play().catch(() => {});
        }
      })
      .catch(() => {
        setCam(false);
        setNote("The webcam didn't open.");
      });
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [cam]);
  // the bubble fades where it is when it goes, and moves only while it's out of sight
  const camAt = cam ? camSpot(view) : "off";
  const [bubble, setBubble] = useState({ spot: camAt, at: camAt === "off" ? "left" : camAt, jump: true });
  if (bubble.spot !== camAt) setBubble({ spot: camAt, at: camAt === "off" ? bubble.at : camAt, jump: bubble.spot === "off" });

  // --- where the week stands (so you know when the ray will come) ---------------------------
  const { state } = useResort();
  const week = unlocksFor(weekTotal(state, resortNow(state)));

  // the words at a speaking pace, or the time the screen needs (taps, scans, the build), whichever is longer
  const elapsed = STARTS[i];
  const recording = rec === "on" || rec === "paused";

  // --- the take clock: real time against the plan ------------------------------------------
  // it runs while recording (the recording's own time, pauses left out), or from "Time me"
  const [practice, setPractice] = useState<number | null>(null);
  const [now, setNow] = useState(() => performance.now());
  const clocking = recording || practice !== null;
  useEffect(() => {
    if (!clocking) return;
    const id = window.setInterval(() => setNow(performance.now()), 250);
    return () => window.clearInterval(id);
  }, [clocking]);
  const real = recording ? secs : practice !== null ? (now - practice) / 1000 : null;
  const realRef = useRef(real);
  realRef.current = real;
  // when (on the take clock) you arrived at this step
  const arrivedAt = useRef<number | null>(null);
  useEffect(() => {
    arrivedAt.current = realRef.current;
  }, [i, clocking]);
  const behind = real === null ? 0 : real - (elapsed + Math.min(Math.max(0, real - (arrivedAt.current ?? real)), beatSecs(beat, WPM)));
  const late = real !== null && behind >= LATE;
  const finish = TOTAL + Math.max(0, behind);
  const showName = name.trim() || "[Your name]";

  return (
    <div className="studio" style={{ ["--prompt-size" as string]: `${size}` }}>
      <div className="st-room" ref={room}>
        <div className="st-fit" style={{ width: W * fit, height: H * fit }}>
          <div ref={stage} className="st-stage" data-layout={view.layout} data-card={view.card?.kind ?? ""} data-cam={camAt} style={{ transform: `scale(${fit})` }}>
            <div className="st-sea" aria-hidden="true" />

            <div className={device("tv")} style={{ transform: transformOf("tv", placing.at.tv) }}>
              <iframe key={`tv${frameKey}`} ref={(el) => void (frames.current.tv = el)} src="/lobby?embed=tv" title="The lobby screen" onLoad={() => loaded("tv")} />
            </div>
            <div className="st-scrim" aria-hidden="true" />

            <div className={device("laptop")} style={{ transform: transformOf("laptop", placing.at.laptop) }}>
              <div className="st-laptop-screen">
                <iframe key={`laptop${frameKey}`} ref={(el) => void (frames.current.laptop = el)} src="/staff?embed=laptop" title="The reef team's laptop" onLoad={() => loaded("laptop")} />
              </div>
              <div className="st-laptop-base" />
            </div>

            <div className={device("phone")} style={{ transform: transformOf("phone", placing.at.phone) }}>
              <div className="st-phone-screen">
                <iframe
                  key={`phone${frameKey}`}
                  ref={(el) => void (frames.current.phone = el)}
                  src="/?embed=phone"
                  title="The guest's phone"
                  allow="camera; microphone"
                  onLoad={() => loaded("phone")}
                />
              </div>
            </div>

            <Cards beat={view} name={showName} />
            {view.prop === "roomcard" && <RoomCardProp key={view.id} />}
            {view.overlay === "email" && <EmailMock key={view.id} coral={coralName} />}
            {view.tag && (
              <p key={`tag-${view.id}`} className="st-tag">
                {view.tag}
              </p>
            )}

            {lowers.map(({ id, item: b, out }) => (
              <div key={id} className={`st-lower${out ? " is-out" : ""}`} data-layout={b.layout}>
                <span className="st-lower-line">{b.lower}</span>
              </div>
            ))}

            <div className={`st-cam${camAt !== "off" ? " is-on" : ""}${bubble.jump ? " is-jump" : ""}`} data-at={bubble.at} aria-hidden="true">
              {cam && <video ref={camVideo} muted playsInline />}
            </div>
          </div>
          {rec === "count" && (
            <div className="st-count" key={count}>
              {count}
            </div>
          )}
        </div>
      </div>

      {/* the line to say, top and centre: right under the webcam, so your eyes stay on it */}
      <section className="st-prompt" aria-label="Script">
        <div className="st-script" key={beat.id}>
          <p className="st-say">{prompter(spoken(beat.say, showName), beat.skip ?? [], late)}</p>
          {(beat.todo || beat.cue || beat.setup) && (
            <div className="st-acts">
              {beat.todo && <p className="st-todo">{beat.todo}</p>}
              {beat.cue && (
                <button type="button" className="st-btn is-cue" onClick={cue}>
                  <kbd>{beat.cue.key.toUpperCase()}</kbd> {beat.cue.label}
                </button>
              )}
              {beat.setup && (
                <button type="button" className="st-btn is-quiet" onClick={() => setup(beat)} title="Set this step up again">
                  ↺ Redo this step
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="st-side st-left" aria-label="Steps">
        <div className="st-nav">
          <button type="button" className="st-btn" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Back a step">
            ‹
          </button>
          <div className="st-where">
            <span className="st-where-sec">{SECTIONS[beat.section]}</span>
            <span className="st-where-n">
              {i + 1} of {BEATS.length} · {clock(elapsed)} of {clock(TOTAL)}
            </span>
          </div>
          <button type="button" className="st-btn is-next" onClick={() => go(i + 1)} disabled={i === BEATS.length - 1} aria-label="Next step">
            ›
          </button>
        </div>
        {BEATS[i + 1] && (
          <p className="st-next">
            <span>Next:</span> {strip(spoken(BEATS[i + 1].say, showName))}
          </p>
        )}
        <div className={`st-clock${late ? " is-late" : ""}`} role="status">
          {real === null ? (
            <button type="button" className="st-btn is-quiet" onClick={() => setPractice(performance.now())} title="Start a practice clock as you start the first line">
              ⏱ Time me
            </button>
          ) : (
            <>
              <span className="st-clock-now">{clock(real)}</span>
              <span>{Math.abs(behind) < 1 ? "on time" : behind > 0 ? `${Math.round(behind)} s behind` : `${Math.round(-behind)} s ahead`}</span>
              {!recording && (
                <button type="button" className="st-btn is-quiet" onClick={() => setPractice(null)}>
                  Stop
                </button>
              )}
            </>
          )}
        </div>
        {real !== null && finish > WARN_AT && <p className="st-clock-warn">On course for {clock(finish)}: skip the words in [brackets]</p>}
        <p className="st-week">{week.next ? `${week.next.name}: ${week.next.left} good thing${week.next.left === 1 ? "" : "s"} away` : "All the sea life is back"}</p>
      </section>

      <section className="st-side st-right" aria-label="Recorder">
        <div className="st-rec">
          {rec ==="idle" || rec === "arming" || rec === "saving" ? (
            <button type="button" className="st-btn is-rec" onClick={record} disabled={!canRecord() || rec !== "idle" || !ready || !!borrowed || !name.trim()}>
              <span className="st-dot" /> {rec === "saving" ? "Saving…" : rec === "arming" ? "Choose “This tab”…" : "Record"}
            </button>
          ) : (
            <div className="st-rec-on">
              <span className={`st-live${rec === "paused" ? " is-paused" : ""}`}>
                <span className="st-dot" /> {rec === "count" ? "Ready…" : clock(secs)}
              </span>
              <button type="button" className="st-btn" onClick={pause} disabled={rec === "count"}>
                {rec === "paused" ? "Resume" : "Pause"}
              </button>
              <button type="button" className="st-btn is-stop" onClick={() => void stop()} disabled={rec === "count"}>
                Stop
              </button>
            </div>
          )}
          <div className="st-toggles">
            <label>
              <input type="checkbox" checked={mic} onChange={(e) => setMic(e.target.checked)} disabled={recording} /> Mic
            </label>
            <label>
              <input type="checkbox" checked={cam} onChange={(e) => setCam(e.target.checked)} /> Me on camera
            </label>
            <label title="Taps the phone for you on steps 13 to 18, in time with your lines">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto demo
            </label>
            <button type="button" className="st-btn is-quiet" onClick={() => setSize((v) => Math.max(0.7, +(v - 0.1).toFixed(2)))} aria-label="Smaller script">
              A−
            </button>
            <button type="button" className="st-btn is-quiet" onClick={() => setSize((v) => Math.min(1.6, +(v + 0.1).toFixed(2)))} aria-label="Bigger script">
              A+
            </button>
          </div>
          <div className="st-row">
            <input className="st-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name, for the title slide" />
            <button type="button" className="st-btn is-quiet" onClick={() => setHelp(true)}>
              How to
            </button>
            <button type="button" className="st-btn is-quiet" onClick={startOver} disabled={recording}>
              Start over
            </button>
          </div>
          <div className="st-row st-checks">
            <span className={`st-ready${ready ? " is-ready" : ""}`} role="status">
              <span className="st-dot" /> {!ready ? "Getting ready…" : name.trim() ? "Ready" : "Type your name to record"}
            </span>
            <Check frames={frames} beat={beat} onShow={setBorrowed} disabled={rec !== "idle"} />
          </div>
          {note && <p className="st-note">{note}</p>}
          {takes.length > 0 && (
            <ul className="st-takes">
              {takes.map((t) => (
                <li key={t.url}>
                  <button type="button" onClick={() => setWatch(t)}>
                    ▶ Take {t.name.match(/take-(\d+)/)?.[1]}
                  </button>
                  <span>
                    {clock(t.secs)} · {megabytes(t.bytes)}
                  </span>
                  <a href={t.url} download={t.name}>
                    Download
                  </a>
                  <button type="button" onClick={() => drop(t)} aria-label={`Delete ${t.name}`}>
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {watch && (
        <div className="st-modal" role="dialog" aria-label={`Watch ${watch.name}`} onClick={() => setWatch(null)}>
          <div className="st-modal-box" onClick={(e) => e.stopPropagation()}>
            <video src={watch.url} controls autoPlay />
            <div className="st-modal-acts">
              <span>
                {watch.name} · {clock(watch.secs)} · {megabytes(watch.bytes)}
              </span>
              <a className="st-btn is-rec" href={watch.url} download={watch.name}>
                Download
              </a>
              <button type="button" className="st-btn" onClick={() => setWatch(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {help && <Help onClose={() => setHelp(false)} />}
    </div>
  );
}

/** where the presenter's camera sits, so it never covers what matters */
function camSpot(b: Beat) {
  // you, big, beside the words
  if (b.card?.kind === "me") return "full";
  // the end card's sources run up the right side: you've said goodbye on the step before
  if (b.card?.kind === "end") return "off";
  if (b.layout === "phone") return "left";
  // every slide keeps its top right corner clear for you
  if (b.layout === "card") return "right-top";
  if (b.layout === "tv") return b.clean ? "right-top" : "off";
  return "off";
}

// --- the cards ---------------------------------------------------------------------------

/** how long words on the stage take to leave (studio.css: .st-card.is-out, .st-lower.is-out) */
const OUT_MS = 250;
/** by then a screen that left has faded out, and a photo has faded in over it (studio.css) */
const FADED_MS = 900;

type Slot<T> = { id: string; item: T; out: boolean };

/**
 * What's on the stage now, and for a moment what was there before, on its way out. With
 * `wait`, the new one comes in only once the old one has gone, so two never show at once.
 */
function useLeaving<T>(id: string | null, item: T, wait: boolean): Slot<T>[] {
  const [slots, setSlots] = useState<Slot<T>[]>(() => (id ? [{ id, item, out: false }] : []));
  const live = useRef(slots);
  live.current = slots;
  const was = useRef(id);
  const latest = useRef(item);
  latest.current = item;
  useEffect(() => {
    if (was.current === id) return;
    was.current = id;
    const leaving = live.current.some((s) => !s.out);
    setSlots((s) => s.map((x) => (x.out ? x : { ...x, out: true })));
    const enter = () => id && setSlots((s) => [...s.filter((x) => x.id !== id), { id, item: latest.current, out: false }]);
    const t = leaving && wait ? window.setTimeout(enter, OUT_MS) : (enter(), 0);
    const gone = window.setTimeout(() => setSlots((s) => s.filter((x) => !x.out)), OUT_MS + 50);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(gone);
    };
  }, [id, wait]);
  return slots;
}

/** The current card; the last one leaves first, then this one comes in. */
function Cards({ beat, name }: { beat: Beat; name: string }) {
  const slots = useLeaving(beat.card ? beat.id : null, beat, true);
  return (
    <>
      {slots.map(({ id, item: b, out }) => (
        <div key={id} className={`st-card is-${b.card!.kind}${out ? " is-out" : ""}`}>
          <CardBody beat={b} name={name} />
        </div>
      ))}
    </>
  );
}

/** Slide words: each word rises in turn (from `delay` seconds), and words between **two stars** land in colour. */
function Rise({ text, from = 0, delay = 0 }: { text: string; from?: number; delay?: number }) {
  let i = from;
  return (
    <>
      {text.split("**").map((part, n) =>
        part
          .split(/(\s+)/)
          .filter(Boolean)
          .map((w, k) =>
            /^\s+$/.test(w) ? (
              " "
            ) : (
              <span key={`${n}.${k}`} className={`stc-w${n % 2 ? " is-accent" : ""}`} style={{ ["--i" as string]: i++, ["--d0" as string]: `${delay}s` }}>
                {w}
              </span>
            ),
          ),
      )}
    </>
  );
}

/** words between **two stars** in colour, without the rise */
function Accent({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, n) =>
        n % 2 ? (
          <span key={n} className="is-accent">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** A giant figure that counts up from `delay`, keeping its width (it starts from the first number with as many digits). */
function CountUp({ value, prefix = "", suffix = "", delay = 0 }: { value: number; prefix?: string; suffix?: string; delay?: number }) {
  const from = 10 ** (String(value).length - 1);
  const [n, setN] = useState(from);
  useEffect(() => {
    const t0 = performance.now() + 250 + delay * 1000;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / 1300));
      setN(Math.round(from + (value - from) * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, from, delay]);
  return (
    <span aria-label={`${prefix}${value}${suffix}`}>
      {prefix && <span className="stc-unit">{prefix}</span>}
      {n}
      {suffix && <span className="stc-unit">{suffix}</span>}
    </span>
  );
}

/**
 * When each line arrives, in seconds: as you say its word (at the script's pace), a beat
 * apart if several share one. `len` is how long it stays lit: until the next word arrives.
 */
type Timed = { d: number; len: number };
function timing(say: string, ats: (string | undefined)[], lead = true): Timed[] {
  const raw = ats.map((at, n) => (at ? (saidAt(say, at, REVEAL_WPM) ?? 0.3 + n * 0.3) + 0.15 : 0.3 + n * 0.3));
  // the first line is up at once, so a slide is never empty while you say its intro
  if (lead && raw.length) raw[0] = Math.min(raw[0], 0.4);
  const d: number[] = [];
  raw.forEach((r, n) => d.push(n === 0 ? r : Math.max(r, d[n - 1] + 0.28)));
  return d.map((x, n) => {
    // lit until the next line with a different word
    const next = raw.findIndex((r, k) => k > n && r !== raw[n]);
    return { d: x, len: next < 0 ? 600 : Math.max(0.4, d[next] - x) };
  });
}
const at = (t: Timed, extra: Record<string, string | number> = {}) => ({ ["--d" as string]: `${t.d}s`, ["--len" as string]: `${t.len}s`, ...extra });

const SEQ_TONES = ["var(--coral)", "var(--cyan)", "var(--gold)", "var(--lime)"];
/** the chart's two groups, in this order always: checked for colour blindness against the chart's panel (#0b1f35) */
const BAR_COLOURS = ["#22a8c4", "#f2558a"];

function Lines({ text }: { text: string | string[] }) {
  return typeof text === "string" ? (
    <p className="stc-r-text">
      <Accent text={text} />
    </p>
  ) : (
    <ul className="stc-r-list">
      {text.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

function CardBody({ beat, name }: { beat: Beat; name: string }) {
  const card = beat.card!;
  const say = spoken(beat.say, name);
  switch (card.kind) {
    case "me": {
      // each on its own word: the code is up long before "Do good"
      const [tag] = timing(say, [card.at], false);
      const [qr] = timing(say, [card.qr], false);
      return (
        <div className={`stc-me${card.photo ? " has-photo" : ""}`}>
          {card.photo && (
            <div className="stc-me-photo">
              <img src={PHOTOS[card.photo].src} alt={PHOTOS[card.photo].alt} />
            </div>
          )}
          <div className="stc-me-words">
            <p className="stc-me-name">{card.title ?? name}</p>
            {card.caption && !card.qr && <p className="stc-me-cap">{card.caption}</p>}
            {card.qr && <LiveQr style={at(qr)} caption={card.caption} />}
            <p className="stc-me-tag">
              <Rise text={card.tagline} delay={tag.d} />
            </p>
          </div>
          {card.credit && <p className="stc-credit">{card.credit}</p>}
        </div>
      );
    }
    case "title": {
      const t = timing(say, card.steps.map((s) => s.at));
      return (
        <div className="stc-title">
          <h1>
            <Rise text="Tidekeeper" />
          </h1>
          <p className="stc-title-for">
            An app for Six Senses La Sagesse, Grenada · <span>{name}</span>
          </p>
          <ol className="stc-steps">
            {card.steps.map((s, n) => (
              <li key={n} className="stc-r is-live" style={at(t[n], { ["--tone" as string]: SEQ_TONES[n % SEQ_TONES.length] })}>
                <span className="stc-step-n">{n + 1}</span>
                {s.text as string}
              </li>
            ))}
          </ol>
          {card.qr && (
            <div className="stc-title-qr">
              <LiveQr style={{ ["--d" as string]: "1.2s" }} caption={card.qr} />
            </div>
          )}
        </div>
      );
    }
    case "panel": {
      const t = timing(say, [...card.rows.map((r) => r.at), card.strip?.at]);
      return (
        <div className={`stc-panel${card.photo ? " has-photo" : ""}${card.map ? " has-map" : ""}${card.cols ? " is-cols" : ""}`}>
          {card.photo && (
            <figure className="stc-panel-photo">
              <img src={PHOTOS[card.photo].src} alt={PHOTOS[card.photo].alt} />
              {card.photoLine && <figcaption>{card.photoLine}</figcaption>}
            </figure>
          )}
          {card.map && (
            <div className="stc-panel-map">
              <CaribbeanMap compact />
            </div>
          )}
          <div className="stc-panel-main">
            {card.title && (
              <h2 className="stc-panel-title">
                <Rise text={card.title} />
              </h2>
            )}
            <div className="stc-rows">
              {card.rows.map((r, n) => (
                <div key={n} className="stc-r is-live" style={at(t[n], { ["--tone" as string]: SEQ_TONES[n % SEQ_TONES.length] })}>
                  {r.head && <p className="stc-r-head">{r.head}</p>}
                  <Lines text={r.text} />
                </div>
              ))}
            </div>
            {card.strip && (
              <div className="stc-strip stc-r" style={at(t[card.rows.length])}>
                <p className="stc-strip-head">{card.strip.head}</p>
                {card.strip.items.map((it, n) => (
                  <p key={n} className="stc-strip-item">
                    <b>{it.head}</b> {it.text as string}
                  </p>
                ))}
              </div>
            )}
            {card.source && <p className="stc-source">{card.source}</p>}
          </div>
        </div>
      );
    }
    case "facts": {
      const t = timing(say, card.items.map((f) => f.at));
      return (
        <div className={`stc-facts is-${card.items.length}`}>
          {card.items.map((f, n) => (
            <div key={n} className="stc-fact stc-r is-live" style={at(t[n], { ["--tone" as string]: n % 2 ? "var(--cyan)" : "var(--coral)" })}>
              <p className={`stc-fact-big${f.big ? " is-words" : ""}`}>
                {f.value !== undefined ? <CountUp value={f.value} prefix={f.prefix} suffix={f.suffix} delay={t[n].d} /> : f.big}
              </p>
              <div className="stc-fact-words">
                <p className="stc-fact-line">{f.line}</p>
                {f.more && <p className="stc-fact-more">{f.more}</p>}
                <p className="stc-source">{f.source}</p>
              </div>
            </div>
          ))}
        </div>
      );
    }
    case "bars": {
      // each bar grows as you say its word; the title and the key are up from the start
      const t = timing(say, card.rows.flatMap((r) => r.bars.map((b) => b.at)), false);
      return (
        <div className="stc-bars">
          <p className="stc-bars-lead">{card.lead}</p>
          <h2 className="stc-bars-title">
            <Rise text={card.title} />
          </h2>
          <ul className="stc-bars-key">
            {card.groups.map((g, k) => (
              <li key={g}>
                <i style={{ background: BAR_COLOURS[k] }} />
                {g}
              </li>
            ))}
          </ul>
          <div className="stc-bars-plot">
            <div className="stc-bars-grid" aria-hidden>
              {[0, 25, 50, 75, 100].map((x) => (
                <span key={x} style={{ left: `${x}%` }}>
                  {x % 50 === 0 && <em>{x}%</em>}
                </span>
              ))}
            </div>
            {card.rows.map((r, n) => (
              <div key={r.label} className="stc-bars-row">
                <p className="stc-bars-label">{r.label}</p>
                {r.bars.map((b, k) => (
                  <div
                    key={k}
                    className="stc-bar"
                    role="img"
                    aria-label={`${card.groups[k]}, ${b.pct}% (${b.count})`}
                    title={`${card.groups[k]} · ${b.pct}% · ${b.count}`}
                    style={at(t[n * 2 + k], { ["--w" as string]: `${b.pct}%`, ["--c" as string]: BAR_COLOURS[k] })}
                  >
                    <i className="stc-bar-fill" />
                    <b className="stc-bar-val">
                      {b.pct}%<small>{b.count}</small>
                    </b>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="stc-source">{card.source}</p>
        </div>
      );
    }
    case "table": {
      const t = timing(say, [...card.rows.map((r) => r.at), card.foot?.at]);
      return (
        <div className="stc-table">
          <div className="stc-tr is-head">
            {card.head.map((h) => (
              <p key={h}>{h}</p>
            ))}
          </div>
          {card.rows.map((r, n) => (
            <div key={n} className={`stc-tr stc-r${r.glow ? " is-live is-said" : ""}`} style={at(t[n])}>
              {r.cells.map((c, k) => (
                <p key={k}>{c}</p>
              ))}
            </div>
          ))}
          {card.foot && (
            <p className="stc-foot stc-r" style={at(t[card.rows.length])}>
              <Accent text={card.foot.text as string} />
            </p>
          )}
          {card.source && <p className="stc-source">{card.source}</p>}
        </div>
      );
    }
    case "pairs": {
      const t = timing(say, card.rows.map((r) => r.at));
      return (
        <div className="stc-pairs">
          <div className="stc-pair is-head">
            <p>{card.head[0]}</p>
            <span />
            <p>{card.head[1]}</p>
          </div>
          {card.rows.map((r, n) => (
            <div key={n} className="stc-pair stc-r is-live" style={at(t[n])}>
              <p>{r.a}</p>
              <span aria-hidden="true">→</span>
              <p>{r.b}</p>
            </div>
          ))}
        </div>
      );
    }
    case "compare": {
      const t = timing(say, [...card.rows.map((r) => r.at), card.foot?.at]);
      return (
        <div className="stc-compare">
          <div className="stc-cmp is-head">
            <span />
            {card.cols.map((c) => (
              <p key={c}>{c}</p>
            ))}
          </div>
          {card.rows.map((r, n) => (
            <div key={n} className={`stc-cmp stc-r${r.us ? " is-us" : ""}`} style={at(t[n])}>
              <div className="stc-cmp-name">
                <p className="stc-cmp-what">{r.name}</p>
                <p className="stc-cmp-who">{r.who}</p>
              </div>
              {r.marks.map((yes, k) => (
                <div key={k} className={`stc-mark${yes ? " is-yes" : " is-no"}`}>
                  <span aria-label={yes ? "yes" : "no"}>{yes ? "✓" : "✗"}</span>
                  <p>{r.notes[k]}</p>
                </div>
              ))}
            </div>
          ))}
          {card.foot && (
            <p className="stc-foot stc-cmp-foot stc-r" style={at(t[card.rows.length])}>
              {card.foot.text as string}
            </p>
          )}
          {card.source && <p className="stc-source">{card.source}</p>}
        </div>
      );
    }
    case "system":
      return <SystemMap card={card} say={say} />;
    case "statement": {
      const t = timing(say, [...card.items.map((r) => r.at), card.foot?.at]);
      return (
        <div className="stc-statement">
          <p className="stc-lead">{card.lead}</p>
          <p className="stc-state">
            <Rise text={card.text} />
          </p>
          <div className="stc-chips">
            {card.items.map((it, n) => (
              <p key={n} className="stc-chip stc-r" style={at(t[n], { ["--tone" as string]: SEQ_TONES[n % SEQ_TONES.length] })}>
                {it.text as string}
              </p>
            ))}
          </div>
          {card.foot && (
            <p className="stc-foot stc-r" style={at(t[card.items.length])}>
              {card.foot.text as string}
            </p>
          )}
        </div>
      );
    }
    case "kit": {
      const t = timing(say, [...card.roles.map((r) => r.at), card.at]);
      return (
        <div className="stc-kit">
          <div className="stc-rows">
            {card.roles.map((r, n) => (
              <div key={n} className="stc-r is-live" style={at(t[n], { ["--tone" as string]: SEQ_TONES[n % SEQ_TONES.length] })}>
                <p className="stc-r-head">{r.head}</p>
                <Lines text={r.text} />
              </div>
            ))}
          </div>
          <Kit style={at(t[card.roles.length])} />
        </div>
      );
    }
    case "strips": {
      // rows with a word light as it's said; rows without one are on screen from the start, unlit
      const cued = card.strips.flatMap((s) => s.rows).filter((r) => r.at);
      const t = timing(say, cued.map((r) => r.at));
      let n = 0;
      let c = 0;
      return (
        <div className="stc-strips">
          {card.strips.map((s) => (
            <section key={s.head} className={`stc-strip-col${s.short ? " is-short" : ""}`}>
              <h2 className="stc-strip-title">{s.head}</h2>
              {s.rows.map((r) => {
                const k = n++;
                const lit = r.at ? t[c++] : null;
                return s.short ? (
                  <p key={k} className={`stc-sr is-line stc-r${lit ? " is-live" : ""}`} style={at(lit ?? { d: 0.3, len: 600 })}>
                    <b>{r.head}</b> {r.text as string}
                  </p>
                ) : (
                  <div key={k} className={`stc-sr stc-r${r.big ? " has-big" : ""}${lit ? " is-live" : ""}`} style={at(lit ?? { d: 0.3, len: 600 })}>
                    {r.big && <p className="stc-sr-big">{r.big}</p>}
                    <div>
                      <p className="stc-r-head">{r.head}</p>
                      <Lines text={r.text} />
                    </div>
                  </div>
                );
              })}
            </section>
          ))}
          {card.source && (
            <p className="stc-source stc-strips-source stc-r" style={at(t[0])}>
              {card.source}
            </p>
          )}
        </div>
      );
    }
    case "end":
      return (
        <div className="stc-end">
          <div className="stc-end-main">
            <h2>Tidekeeper</h2>
            <p className="stc-by">{name}</p>
            <p className="stc-for">for Six Senses La Sagesse, Grenada</p>
            <LiveQr caption="Scan to try it yourself" />
          </div>
          <div className="stc-sources">
            <p className="stc-sources-head">Sources</p>
            <ul>
              {SOURCES.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
      );
  }
}

/** the live app's QR code and address, for anyone watching to try it */
function LiveQr({ caption, style }: { caption?: string; style?: CSSProperties }) {
  const qr = useQr(LIVE_URL, 480);
  return (
    <div className="stc-qr stc-r" style={style}>
      {qr ? <img src={qr} alt={`QR code for ${LIVE_URL}`} /> : <span className="stc-qr-blank" />}
      <p>
        {caption && <b>{caption}</b>}
        {LIVE_URL.replace(/^https:\/\/|\/$/g, "")}
      </p>
    </div>
  );
}

/** The real things it needs, as printed: the room card, a water station's code, a host's card, and the reef screen. */
function Kit({ style }: { style: CSSProperties }) {
  const station = useQr(`${LIVE_URL}s/POOL`, 360);
  const host = useQr(`${LIVE_URL}s/EARTHLAB`, 360);
  return (
    <div className="stc-kit-things stc-r" style={style}>
      <figure className="stc-thing">
        <div className="stc-thing-card">
          <img src={ROOMCARD.art} alt="" />
          <span>{ROOMCARD.title}</span>
        </div>
        <figcaption>Room card · one per room</figcaption>
      </figure>
      <figure className="stc-thing">
        {station ? <img className="stc-thing-qr" src={station} alt="The pool water station's code" /> : <span className="stc-thing-qr" />}
        <figcaption>Water-station code · POOL</figcaption>
      </figure>
      <figure className="stc-thing">
        {host ? <img className="stc-thing-qr" src={host} alt="The Earth Lab host's card" /> : <span className="stc-thing-qr" />}
        <figcaption>Host card · Earth Lab</figcaption>
      </figure>
      <figure className="stc-thing">
        <img className="stc-thing-screen" src="/photos/reefscreen.jpg" alt="The reef screen" />
        <figcaption>Reef screen · in the Earth Lab</figcaption>
      </figure>
    </div>
  );
}

/** the system map's little pictures: plain line drawings, one colour */
const ICONS: Record<Icon, ReactNode> = {
  card: (
    <>
      <rect x="7" y="10" width="26" height="20" rx="3" />
      <path d="M12 17h10M12 23h16" />
    </>
  ),
  phone: (
    <>
      <rect x="12" y="5" width="16" height="30" rx="3.5" />
      <path d="M18 30.5h4" />
    </>
  ),
  drop: <path d="M20 6c-6 8-9 12.5-9 17a9 9 0 0 0 18 0c0-4.5-3-9-9-17z" />,
  bed: (
    <>
      <rect x="8" y="11" width="24" height="18" rx="2.5" />
      <path d="M8 17.5h24M8 23h24" />
    </>
  ),
  bill: <path d="M11 6h18v28l-3-2-3 2-3-2-3 2-3-2-3 2zM15 13h10M15 19h10M15 25h6" />,
  badge: (
    <>
      <rect x="10" y="7" width="20" height="27" rx="3" />
      <circle cx="20" cy="17" r="4" />
      <path d="M14.5 28h11" />
    </>
  ),
  diver: <path d="M20 34V21m0 4-6-8m6 5 6-8m-12 3-2-6m2 6 4-5m8 2-2-5m2 5 4-4" />,
  mail: (
    <>
      <rect x="7" y="11" width="26" height="18" rx="2.5" />
      <path d="m8 12.5 12 9 12-9" />
    </>
  ),
};

/** where each box sits on the map (left, top, width, height, in stage pixels) */
const SYS_BOX: Record<string, [number, number, number, number]> = {
  a0: [0, 96, 400, 128],
  a1: [0, 254, 400, 128],
  b0: [470, 96, 255, 112],
  b1: [745, 96, 255, 112],
  b2: [470, 222, 255, 112],
  b3: [745, 222, 255, 112],
  hub: [470, 376, 530, 200],
  c0: [1080, 96, 400, 158],
  c1: [1080, 284, 400, 128],
};
const SYS_HEAD: [number, number][] = [
  [0, 400],
  [470, 530],
  [1080, 400],
];
/** the wires between them, and the long way home along the bottom */
const SYS_WIRE = {
  a: "M200 224V254",
  aHub: "M400 318C440 318 430 476 470 476",
  bHub: "M735 334V376",
  hubC: "M1000 476C1042 476 1038 175 1080 175",
  c: "M1280 254V284",
  loop: "M1280 412V612Q1280 646 1246 646H234Q200 646 200 612V382",
};

/**
 * Everything at once, joined up: the guest's side, the resort's routines that count each
 * choice, the one reef they all add up on, and what follows the guest home. Each part
 * arrives as you name it; then the wires keep flowing, so it reads as one live system.
 */
function SystemMap({ card, say }: { card: Extract<Card, { kind: "system" }>; say: string }) {
  const [ta, tb, th, tc, tl] = timing(say, [card.cols[0].at, card.cols[1].at, card.hub.at, card.cols[2].at, card.loop.at]);
  const later = (t: Timed, s: number): Timed => ({ d: t.d + s, len: t.len });
  const colT = [ta, tb, tc];
  const wires: [keyof typeof SYS_WIRE, Timed][] = [
    ["a", later(ta, 0.4)],
    ["bHub", th],
    ["aHub", later(th, 0.2)],
    ["hubC", tc],
    ["c", later(tc, 0.4)],
    ["loop", tl],
  ];
  const place = (k: string, t: Timed, extra: Record<string, string | number> = {}) => {
    const [x, y, w, h] = SYS_BOX[k];
    return at(t, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, ...extra });
  };
  return (
    <div className="stc-system">
      <h2 className="stc-sys-title">
        <Rise text={card.title} />
      </h2>
      <div className="stc-sys">
        <svg className="stc-sys-wires" viewBox="0 0 1480 700" aria-hidden="true">
          <defs>
            <marker id="stc-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M0 0 10 5 0 10z" fill="var(--cyan)" />
            </marker>
          </defs>
          {wires.map(([k, t]) => (
            <g key={k} style={at(t)}>
              <path className="stc-wire" d={SYS_WIRE[k]} pathLength={1} />
              <path className="stc-wire-flow" d={SYS_WIRE[k]} pathLength={1} markerEnd="url(#stc-arrow)" />
            </g>
          ))}
        </svg>
        {card.cols.map((col, n) => (
          <div key={col.head} className="stc-sys-head stc-r" style={at(colT[n], { left: `${SYS_HEAD[n][0]}px`, width: `${SYS_HEAD[n][1]}px`, ["--tone" as string]: SEQ_TONES[n] })}>
            <p className="stc-sys-tag">{col.head}</p>
            <p className="stc-sys-line">{col.line}</p>
          </div>
        ))}
        {card.cols.flatMap((col, n) =>
          col.nodes.map((node, k) => (
            <div
              key={`${n}.${k}`}
              className={`stc-node stc-r${n === 1 ? " is-small" : ""}`}
              style={place(`${"abc"[n]}${k}`, later(colT[n], k * 0.18), { ["--tone" as string]: SEQ_TONES[n] })}
            >
              <svg className="stc-node-icon" viewBox="0 0 40 40" aria-hidden="true">
                {ICONS[node.icon]}
              </svg>
              <div>
                <p className="stc-node-name">{node.name}</p>
                <p className="stc-node-line">{node.line}</p>
              </div>
            </div>
          )),
        )}
        <div className="stc-node is-hub stc-r is-live" style={place("hub", th, { ["--tone" as string]: "var(--gold)" })}>
          <img src="/photos/reefscreen.jpg" alt="The reef screen" />
          <div>
            <p className="stc-node-name">{card.hub.name}</p>
            <p className="stc-node-line">{card.hub.line}</p>
          </div>
        </div>
        <p className="stc-sys-loop stc-r" style={at(tl)}>
          {card.loop.text}
        </p>
      </div>
    </div>
  );
}

/** The room card, held up to the camera as you say "this card" (the printed one, at a size the video can read). */
function RoomCardProp() {
  return (
    <div className="st-prop" aria-hidden="true">
      <div className="st-prop-card">
        <img src={ROOMCARD.art} alt="" />
        <div className="st-prop-body">
          <p className="st-prop-title">{ROOMCARD.title}</p>
          <p className="st-prop-line">{ROOMCARD.line}</p>
          <PropQr />
        </div>
      </div>
      <p className="st-prop-cap">Tidekeeper room card · one per room</p>
    </div>
  );
}
function PropQr() {
  const qr = useQr(LIVE_URL, 360);
  return qr ? <img className="st-prop-qr" src={qr} alt="" /> : <span className="st-prop-qr" />;
}

/** The monthly email a guest gets, if they ask for it: their coral's photo, and a way back. */
function EmailMock({ coral }: { coral: string }) {
  return (
    <div className="st-email" aria-hidden="true">
      <p className="st-email-from">Tidekeeper · Six Senses La Sagesse</p>
      <p className="st-email-subject">{coral}, month 3</p>
      <img src={PHOTOS.nursery.src} alt="" />
      <p className="st-email-line">This month&rsquo;s photo: {coral} has grown on its nursery tree. Next stop, Grenada&rsquo;s reef.</p>
      <span className="st-email-btn">Come and see {coral}</span>
      <p className="st-email-note">Links to direct booking, with a perk · only if you opted in</p>
    </div>
  );
}

/**
 * Where Grenada is, for someone who has never heard of it: the Caribbean from the US to
 * South America, Grenada pinned at its south-east corner, and the line its visitors fly.
 */
function CaribbeanMap({ compact = false }: { compact?: boolean }) {
  const [px, py] = MAP.pin;
  const [fx, fy] = MAP.from;
  // the flight bows out over the Atlantic, clear of the islands
  const arc = `M${fx} ${fy} Q${(fx + px) / 2 + 170} ${(fy + py) / 2 - 190} ${px - 10} ${py - 14}`;
  return (
    <div className={`stc-map${compact ? " is-compact" : ""}`}>
      <svg viewBox="0 0 1920 1080" aria-hidden="true">
        <path className="stc-map-land" d={MAP.land} />
        <path className="stc-map-grenada" d={MAP.grenada} />
        <path className="stc-map-arc" d={arc} pathLength={1} />
        <circle className="stc-map-ring" cx={px} cy={py} r={18} />
        <circle className="stc-map-pin" cx={px} cy={py} r={13} />
        <circle className="stc-map-from" cx={fx} cy={fy} r={10} />
      </svg>
      <p className="stc-map-label is-us" style={{ left: fx - 30, top: fy - 112 }}>
        United States
      </p>
      <p className="stc-map-label is-sea" style={compact ? { left: 1010, top: 610 } : { left: 560, top: 640 }}>
        Caribbean Sea
      </p>
      <p className="stc-map-label is-gren" style={{ right: 1920 - px + 40, top: py - 92 }}>
        <span>Grenada</span>
        Six Senses La Sagesse
      </p>
      {!compact && (
        <p className="stc-map-label is-flow" style={{ left: 1290, top: 300 }}>
          <span>54%</span>
          of Grenada's visitors come from the US
        </p>
      )}
    </div>
  );
}

/** every fact in the video, as the end card lists it (links are in VIDEO_SCRIPT.md) */
const SOURCES = [
  "Six Senses; IHG 2019: brand, Earth Lab, Impact Fund",
  "La Sagesse: Six Senses; Michelin Guide; Mr & Mrs Smith",
  "Grenada Tourism Authority, via Travel Weekly",
  "Lenzen et al., Nature Climate Change 2018",
  "NOAA: staghorn coral; Coral Reef Watch and ICRI 2025",
  "Grenada Tourism Satellite Account 2024 (2018 data)",
  "Booking.com Sustainable Travel 2025 and 2026",
  "My survey: 15 travellers, 2026",
  "EU Directive 2024/825; US FTC Green Guides",
  "EHL Hospitality Industry Outlook 2026; AHLA 2026",
  "Four Seasons Maldives; Six Senses Laamu; Marriott; Accor; UNEP",
  "Goldstein, Cialdini & Griskevicius, J. Consumer Research 2008",
  "AHLA, via Smithsonian: towel reuse; Deloitte 2025",
  "Perry Institute: Reef Rescue Network, Grenada 2025; 'Adopt a Coral', US$25 (a benchmark)",
  "GEF: lionfish in the Caribbean",
  "Cloudbeds: online travel agency commissions",
  "Map: Natural Earth. Photos: Wikimedia Commons (SunCat, CC BY 2.0; Stefan und Bille, CC BY-SA 3.0; Stabbur's Master, CC BY-SA 2.0); NOAA",
];

// --- the how-to ------------------------------------------------------------------------------

function Help({ onClose }: { onClose: () => void }) {
  return (
    <div className="st-modal" role="dialog" aria-label="How to record" onClick={onClose}>
      <div className="st-modal-box st-help" onClick={(e) => e.stopPropagation()}>
        <h2>Record the whole video here</h2>
        <ol>
          <li>
            Use <b>Chrome</b> or <b>Edge</b> on a computer, plugged in. Close other tabs. Press <kbd>F11</kbd> (Windows) or <kbd>Ctrl</kbd>
            <kbd>⌘</kbd>
            <kbd>F</kbd> (Mac) for full screen. The line to say is at the top, right under your camera; <b>A+</b> makes it bigger. The steps are on the left, the recorder on the right. Only the stage in the middle is recorded.
          </li>
          <li>
            Press <b>Check this computer</b> once: it sets the picture quality so the video stays smooth on this computer.
          </li>
          <li>Type your name for the title slide. Plug in earphones with a mic if you have them.</li>
          <li>
            Press <b>Start over</b>, wait for the light to say <b>Ready</b>, then press <b>Record</b>. Choose <b>This tab</b> and allow the microphone. After 3,
            2, 1, read the script with a smile: the bright words are the ones to land.
          </li>
          <li>
            <kbd>→</kbd> or a presentation clicker moves to the next step: the screens move and set themselves up. <kbd>←</kbd> goes back. Some steps have a key
            for something to happen on cue (like <kbd>T</kbd> for the lionfish at the till).
          </li>
          <li>
            <b>Auto demo</b> (on) taps the phone for you on steps 13 to 18, in time with your lines: just talk, and press → when you finish each line. Untick it
            to tap the phone yourself.
          </li>
          <li>
            The <b>take clock</b> on the left runs while you record (or press <b>Time me</b> to practise). It turns amber when you're 4 seconds behind; then the
            words in [brackets] are safe to skip.
          </li>
          <li>Tick <b>Me on camera</b>: you're big at the start and the end, and in the corner on the slides. Hold your bottle up when the script says so.</li>
          <li>
            Fluffed a line? <b>Pause</b>, go back a step, <b>Resume</b>. Cut the pause out later, or record each section as its own take.
          </li>
          <li>
            <b>Stop</b>, watch it, and <b>Download</b>. Trim and add music in Clipchamp (Windows), iMovie (Mac) or CapCut. Export at 1080p, under 5:00.
          </li>
        </ol>
        <p className="st-help-note">
          Only the stage is recorded: the script, these buttons and your mouse pointer stay out. Everything runs on this computer alone, and{" "}
          <b>Start over</b> resets it to a fresh morning.
        </p>
        <button type="button" className="st-btn is-rec" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}

// --- text helpers ------------------------------------------------------------------------------

function bold(s: string, from = 0, pre = ""): ReactNode[] {
  return s.split("**").map((part, n) => ((n + from) % 2 ? <strong key={`${pre}${n}`}>{part}</strong> : part));
}

/** the line to say: words you can leave out are marked, and bracketed once you're behind */
function prompter(say: string, skip: string[], late: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = say;
  let stars = 0;
  for (;;) {
    const hits = skip.map((w) => ({ w, k: rest.indexOf(w) })).filter((h) => h.k >= 0);
    if (!hits.length) break;
    const { w, k } = hits.reduce((a, b) => (b.k < a.k ? b : a));
    const before = rest.slice(0, k);
    out.push(...bold(before, stars, `${out.length}-`));
    stars += before.split("**").length - 1;
    out.push(
      <span key={`skip${out.length}`} className={`st-skip${late ? " is-late" : ""}`}>
        {late ? `[${w}]` : w}
      </span>,
    );
    rest = rest.slice(k + w.length);
  }
  out.push(...bold(rest, stars, `${out.length}-`));
  return out;
}
const strip = (s: string) => s.replace(/\*\*/g, "");
