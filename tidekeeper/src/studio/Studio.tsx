import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "../styles/studio.css";
import { BEATS, SECTIONS, SHOWS, spoken, words, type Beat, type Card } from "./beats.ts";
import { canKeepOut, canRecord, clock, megabytes, Recorder, type Take } from "./recorder.ts";
import { STUDIO_KEYS, type FrameApi } from "./frame.ts";
import { nextSeaLife, studioHookGrow, studioPrepare, setWeekTotal, weekTotal, WEEK_PRESETS, resortNow } from "../lib/store.ts";
import { unlocksFor } from "../lib/actions.ts";
import { PHOTOS } from "../lib/places.ts";
import { useResort } from "../lib/live.ts";
import type { ReefShot } from "../reef3d/shot.ts";

/**
 * The studio: film the whole demo on one computer.
 *
 * One 1920×1080 stage holds the guest's phone, the reef team's laptop and the lobby
 * screen, each a real copy of the app in its own frame, all sharing one resort. You step
 * through the script with the arrow keys (or a presentation clicker); each step moves the
 * screens into place, shows its card, and sets up what's about to happen. The prompter
 * below shows what to say and what to click. Record straight from here: the video is just
 * the stage, never the prompter.
 */

const BEAT_KEY = "tk-studio-beat";
const NAME_KEY = "tk-studio-name";
const OVER_KEY = "tk-studio-big";
const W = 1920;
const H = 1080;

type LobbyApi = { shot: (s: ReefShot | null) => void; clean: (on: boolean) => void; lapse: () => void };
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
  const [phoneKey, setPhoneKey] = useState(0);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  // Big stage (the sharpest recording) wherever the prompter can stay out of the video
  const [over, setOver] = useState(() => canKeepOut() && localStorage.getItem(OVER_KEY) !== "0");
  const [up, setUp] = useState(false);
  const [labels, setLabels] = useState(true);
  const [help, setHelp] = useState(firstOpen);
  const [size, setSize] = useState(1); // the prompter's text

  const frames = useRef<Frames>({ phone: null, laptop: null, tv: null });
  const beatRef = useRef(beat);
  beatRef.current = beat;

  useEffect(() => sessionStorage.setItem(BEAT_KEY, String(i)), [i]);
  useEffect(() => localStorage.setItem(NAME_KEY, name), [name]);
  useEffect(() => localStorage.setItem(OVER_KEY, over ? "1" : "0"), [over]);

  // --- the screens follow the beat ---------------------------------------------------
  const apply = useCallback(async (which: keyof Frames | "all" = "all") => {
    const b = beatRef.current;
    const show = SHOWS[b.layout];
    const tvOn = show.tv && b.card?.kind !== "photo";
    const f = frames.current;
    if (which === "all" || which === "phone") void frameApi<FrameApi>(f.phone, "__tkFrame").then((a) => a?.sleep(!show.phone));
    if (which === "all" || which === "tv") {
      // the phone sits over the lobby's QR code in the corner layout: hide the code there
      f.tv?.contentDocument?.documentElement.classList.toggle("is-pip", b.layout === "pip");
      void frameApi<FrameApi>(f.tv, "__tkFrame").then((a) => a?.sleep(!tvOn));
      if (tvOn)
        void frameApi<LobbyApi>(f.tv, "__tk").then((a) => {
          a?.shot(b.tv ?? null);
          a?.clean(!!b.clean);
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
  }, []);
  useEffect(() => void apply(), [i, apply]);

  const setup = useCallback((b: Beat) => {
    if (b.setup === "prepare") {
      studioPrepare();
      setPhoneKey((k) => k + 1); // a new guest opens the link
    } else if (b.setup === "ray3") {
      setWeekTotal(WEEK_PRESETS.find((p) => p.id === "ray")!.total);
    } else if (b.setup === "lapse") {
      void frameApi<LobbyApi>(frames.current.tv, "__tk").then((a) => a?.lapse());
    }
  }, []);

  // moving forward sets the next step up; going back never undoes anything
  const iRef = useRef(i);
  iRef.current = i;
  const go = useCallback(
    (to: number) => {
      const n = Math.max(0, Math.min(BEATS.length - 1, to));
      if (n === iRef.current) return;
      if (n > iRef.current) setup(BEATS[n]);
      iRef.current = n;
      setI(n);
    },
    [setup],
  );

  const cue = useCallback(() => {
    const c = beatRef.current.cue;
    if (!c) return;
    if (c.kind === "hook") studioHookGrow();
    else if (c.kind === "ray") nextSeaLife();
    else if (c.kind === "lapse") void frameApi<LobbyApi>(frames.current.tv, "__tk").then((a) => a?.lapse());
  }, []);

  const startOver = () => {
    if (!window.confirm("Start over? This resets the phone, the laptop and the lobby to a fresh morning.")) return;
    studioPrepare();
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
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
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
    const ro = new ResizeObserver(() => setFit(Math.min(el.clientWidth / W, el.clientHeight / H)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [over]);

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
    setRec("saving");
    const take = await r.stop(++made.current);
    recorder.current = null;
    setRec("idle");
    if (take) {
      setTakes((t) => [...t, take]);
      setWatch(take);
    }
  }, []);

  const record = async () => {
    if (!stage.current) return;
    const r = new Recorder();
    r.onEnded = () => void stop();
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
      setCount(n);
      setRec("count");
      await new Promise((ok) => setTimeout(ok, 900));
    }
    setCount(0);
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    r.start();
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
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 640 }, facingMode: "user" }, audio: false })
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

  // --- where the week stands (so you know when the ray will come) ---------------------------
  const { state } = useResort();
  const week = unlocksFor(weekTotal(state, resortNow(state)));

  const elapsed = BEATS.slice(0, i).reduce((s, b) => s + words(b.say), 0);
  const total = BEATS.reduce((s, b) => s + words(b.say), 0);
  const recording = rec === "on" || rec === "paused";
  const showName = name.trim() || "[Your name]";

  return (
    <div className={`studio${over ? " is-over" : ""}`} style={{ ["--prompt-size" as string]: `${size}` }}>
      <div className="st-room" ref={room}>
        <div className="st-fit" style={{ width: W * fit, height: H * fit }}>
          <div ref={stage} className="st-stage" data-layout={beat.layout} data-cam={cam ? camSpot(beat) : "off"} style={{ transform: `scale(${fit})` }}>
            <div className="st-sea" aria-hidden="true" />

            <div className="st-device st-tv">
              <iframe key={`tv${frameKey}`} ref={(el) => void (frames.current.tv = el)} src="/lobby?embed=tv" title="The lobby screen" onLoad={() => void apply("tv")} />
            </div>
            <div className="st-scrim" aria-hidden="true" />

            <div className="st-device st-laptop">
              <div className="st-laptop-screen">
                <iframe key={`laptop${frameKey}`} ref={(el) => void (frames.current.laptop = el)} src="/staff?embed=laptop" title="The reef team's laptop" onLoad={() => void apply("laptop")} />
              </div>
              <div className="st-laptop-base" />
            </div>

            <div className="st-device st-phone">
              <div className="st-phone-screen">
                <iframe
                  key={`phone${frameKey}.${phoneKey}`}
                  ref={(el) => void (frames.current.phone = el)}
                  src="/?embed=phone"
                  title="The guest's phone"
                  allow="camera; microphone"
                  onLoad={() => void apply("phone")}
                />
              </div>
            </div>

            <Cards beat={beat} name={showName} />

            {beat.lower && (
              <div key={beat.id} className="st-lower">
                <span className="st-lower-label">{beat.lower.label}</span>
                <span className="st-lower-line">{beat.lower.line}</span>
              </div>
            )}
            {labels && beat.card?.kind !== "title" && beat.card?.kind !== "end" && (
              <div className="st-section" key={`s${beat.section}`}>
                <b>{String(beat.section).padStart(2, "0")}</b> {SECTIONS[beat.section]}
              </div>
            )}

            <div className="st-cam" aria-hidden="true">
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

      <section className={`st-panel${up ? " is-up" : ""}`} aria-label="Prompter and recorder">
        <div className="st-nav">
          <button type="button" className="st-btn" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Back a step">
            ‹
          </button>
          <div className="st-where">
            <span className="st-where-sec">
              {beat.section} · {SECTIONS[beat.section]}
            </span>
            <span className="st-where-n">
              Step {i + 1} of {BEATS.length} · ≈{clock((elapsed / 150) * 60)} of {clock((total / 150) * 60)}
            </span>
          </div>
          <button type="button" className="st-btn is-next" onClick={() => go(i + 1)} disabled={i === BEATS.length - 1} aria-label="Next step">
            ›
          </button>
        </div>

        <div className="st-prompt">
          <p className="st-say">{bold(spoken(beat.say, showName))}</p>
          {beat.todo && <p className="st-todo">{beat.todo}</p>}
          <div className="st-acts">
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
            <span className="st-week">{week.next ? `${week.next.name}: ${week.next.left} good thing${week.next.left === 1 ? "" : "s"} away` : "All the sea life is back"}</span>
          </div>
          {BEATS[i + 1] && <p className="st-next">Next: {strip(spoken(BEATS[i + 1].say, showName)).slice(0, 90)}…</p>}
        </div>

        <div className="st-rec">
          {rec === "idle" || rec === "arming" || rec === "saving" ? (
            <button type="button" className="st-btn is-rec" onClick={record} disabled={!canRecord() || rec !== "idle"}>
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
            <label>
              <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} /> Section labels
            </label>
            {canKeepOut() && (
              <label className="is-keep" title="The stage fills the screen; the prompter floats over it and stays out of the video">
                <input type="checkbox" checked={over} onChange={(e) => setOver(e.target.checked)} /> Big stage
              </label>
            )}
            {over && (
              <button type="button" className="st-btn is-quiet" onClick={() => setUp((u) => !u)} title="Move the prompter to the other corner">
                {up ? "↓ Move down" : "↑ Move up"}
              </button>
            )}
          </div>
          <div className="st-row">
            <input className="st-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name, for the title card" />
            <button type="button" className="st-btn is-quiet is-hide-over" onClick={() => setSize((s) => (s >= 1.3 ? 0.85 : s + 0.15))} title="Prompter text size">
              Aa
            </button>
            <button type="button" className="st-btn is-quiet" onClick={() => setHelp(true)}>
              How to
            </button>
            <button type="button" className="st-btn is-quiet" onClick={startOver} disabled={recording}>
              Start over
            </button>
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
  if (b.layout === "phone") return "left";
  if (b.layout === "card") return b.card?.kind === "photo" ? "right-top" : "right";
  if (b.layout === "tv") return b.clean ? "right-top" : "off";
  return "off";
}

// --- the cards ---------------------------------------------------------------------------

type Slot = { beat: Beat; out: boolean };

/** The current card, with the last one fading out under it. */
function Cards({ beat, name }: { beat: Beat; name: string }) {
  const [slots, setSlots] = useState<Slot[]>(() => (beat.card ? [{ beat, out: false }] : []));
  useEffect(() => {
    setSlots((s) => [...s.filter((x) => !x.out && x.beat.id !== beat.id).map((x) => ({ ...x, out: true })), ...(beat.card ? [{ beat, out: false }] : [])]);
    const t = window.setTimeout(() => setSlots((s) => s.filter((x) => !x.out)), 700);
    return () => window.clearTimeout(t);
  }, [beat]);
  return (
    <>
      {slots.map(({ beat: b, out }) => (
        <div key={b.id} className={`st-card is-${b.card!.kind}${out ? " is-out" : ""}`}>
          <CardBody card={b.card!} name={name} />
        </div>
      ))}
    </>
  );
}

function CardBody({ card, name }: { card: Card; name: string }) {
  switch (card.kind) {
    case "title":
      return (
        <div className="stc-title">
          <img className="stc-mark" src="/icon.svg" alt="" />
          <p className="stc-eyebrow">Six Senses La Sagesse · Grenada</p>
          <h1>Tidekeeper</h1>
          <p className="stc-line">Every good choice grows a coral.</p>
          <p className="stc-by">
            {name} · DECA × EHL Hospitality Sustainability Innovation Challenge
          </p>
        </div>
      );
    case "stat":
      return (
        <div className="stc-stat">
          <p className="stc-big">{card.big}</p>
          <p className="stc-line">{card.line}</p>
          {card.small && <p className="stc-small">{card.small}</p>}
          <p className="stc-source">Source: {card.source}</p>
        </div>
      );
    case "quote":
      return (
        <div className="stc-quote">
          {card.eyebrow && <p className="stc-eyebrow">{card.eyebrow}</p>}
          <p className="stc-text">{card.text}</p>
        </div>
      );
    case "list":
      return (
        <div className="stc-list">
          <h2>{card.title}</h2>
          <ol style={{ ["--n" as string]: card.items.length }}>
            {card.items.map((it, n) => (
              <li key={it.head} style={{ ["--i" as string]: n }}>
                <b>{it.head}</b>
                {it.text && <span>{it.text}</span>}
              </li>
            ))}
          </ol>
          {card.foot && <p className="stc-foot">{card.foot}</p>}
        </div>
      );
    case "photo": {
      const p = PHOTOS[card.photo];
      return (
        <div className="stc-photo">
          <img src={p.src} alt={p.alt} />
          <div className="stc-photo-words">
            <h2>{card.title}</h2>
            <p>{card.line}</p>
          </div>
          <p className="stc-credit">
            Photo: {p.credit}, {p.license}, via Wikimedia Commons
          </p>
        </div>
      );
    }
    case "end":
      return (
        <div className="stc-end">
          <img className="stc-mark" src="/icon.svg" alt="" />
          <h2>Tidekeeper</h2>
          <p className="stc-line">for Six Senses La Sagesse, Grenada</p>
          <p className="stc-by">{name}</p>
          <p className="stc-disclaimer">A student concept. Not affiliated with or endorsed by Six Senses or IHG.</p>
          <div className="stc-sources">
            <p>
              <b>Sources</b> NOAA Fisheries, Staghorn coral · IUCN Red List update, Nov 2024 · IW:LEARN, Caribbean coral restoration · Booking.com Sustainable Travel Report 2023 · Stackla consumer
              study 2019 · McKinsey, The value of getting personalization right · Six Senses, Sustainability and La Sagesse opening · Ocean Spirits, Grenada
            </p>
            <p>
              <b>Photos</b> Wikimedia Commons: Stefan und Bille (CC BY-SA 3.0), NOAA (public domain), and others credited in the app. The reef is drawn live in three.js.
            </p>
          </div>
        </div>
      );
  }
}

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
            <kbd>F</kbd> (Mac) for full screen. <b>Big stage</b> fills the screen with the stage and floats this prompter in a corner (it never shows in the video). <b>Move up</b> if it's in the way.
          </li>
          <li>Type your name for the title card. Plug in earphones with a mic if you have them.</li>
          <li>
            Press <b>Record</b>, choose <b>This tab</b>, and allow the microphone. After 3, 2, 1, read the prompter.
          </li>
          <li>
            <kbd>→</kbd> or a presentation clicker moves to the next step: the screens move and set themselves up. <kbd>←</kbd> goes back. Some steps have a key
            for something to happen on cue (like <kbd>G</kbd>).
          </li>
          <li>Click and type on the phone and the laptop as you would on a real one. A dot shows the viewer where you tapped.</li>
          <li>
            Fluffed a line? <b>Pause</b>, go back a step, <b>Resume</b>. Cut the pause out later, or record each section as its own take.
          </li>
          <li>
            <b>Stop</b>, watch it, and <b>Download</b>. Trim and add music in Clipchamp (Windows), iMovie (Mac) or CapCut. Export at 1080p, under 5:00.
          </li>
        </ol>
        <p className="st-help-note">
          Only the stage is recorded: the prompter, these buttons and your mouse pointer stay out. Everything runs on this computer alone, and{" "}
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

function bold(s: string): ReactNode[] {
  return s.split("**").map((part, n) => (n % 2 ? <strong key={n}>{part}</strong> : part));
}
const strip = (s: string) => s.replace(/\*\*/g, "");
