import { useEffect, useRef, useState, type CSSProperties } from "react";
import { PACES, suggestNames, type Pace } from "../lib/actions.ts";
import { useResort } from "../lib/live.ts";
import { updateMyStay, type Stay } from "../lib/store.ts";
import { advanceScroll, clamp01, smootherstep, type ScrollMotion } from "../reef3d/motion.ts";
import { Button, Icon, reduced, type IconName } from "../components/ui.tsx";
import { tagLabel, useShot } from "./stage.ts";
import { CORAL_COLOURS } from "./look.ts";
import { Feel } from "./Feel.tsx";

const tone = (t: string) => ({ "--tone": t }) as CSSProperties;

/**
 * The arrival: high over La Sagesse bay, then down through the water to your coral.
 * Scrolling (or dragging) dives; "Dive in" does it for you. The drawn dive follows the
 * scroll on a capped spring, so a flick can't skip it.
 */
export function Dive({ onDone }: { onDone: () => void }) {
  const progress = useRef({ current: 0 }).current;
  useShot({ kind: "dive", progress });
  const [end, setEnd] = useState(false);
  const [started, setStarted] = useState(false);
  const auto = useRef<{ from: number; at: number } | null>(null);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let motion: ScrollMotion = { value: 0, velocity: 0 };
    let ended = false;
    const room = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (auto.current) {
        // "Dive in": scroll the page down over 3.2 s, eased at both ends
        const k = clamp01((now - auto.current.at) / 3200);
        const to = auto.current.from + (1 - auto.current.from) * smootherstep(k);
        window.scrollTo({ top: to * room() });
        if (k >= 1) auto.current = null;
      }
      const target = clamp01(window.scrollY / room());
      motion = reduced() ? { value: target, velocity: 0 } : advanceScroll(motion, target, dt, auto.current ? 0.5 : 0.3);
      progress.current = motion.value;
      const atEnd = motion.value > 0.985;
      if (atEnd !== ended) {
        ended = atEnd;
        setEnd(atEnd);
      }
      setStarted(motion.value > 0.02 || !!auto.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress]);

  const diveIn = () => {
    const room = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    auto.current = { from: clamp01(window.scrollY / room), at: performance.now() };
  };

  return (
    <section className="g-dive">
      <div className="g-dive-ui">
        {end ? (
          <h1 className="g-title g-dive-end">This one's waiting for you.</h1>
        ) : (
          <header className={`g-dive-brand${started ? " is-gone" : ""}`}>
            <span className="g-brand">Six Senses</span>
            <span className="g-brand-place">La Sagesse · Grenada</span>
          </header>
        )}
        {end ? (
          <div className="g-dive-start g-dive-end">
            <Button onClick={onDone}>What is it?</Button>
          </div>
        ) : (
          <div className={`g-dive-start${started ? " is-gone" : ""}`}>
            <Button onClick={diveIn} tabIndex={started ? -1 : 0}>
              Dive in
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

const HOW: { icon: IconName; tone: string; title: string; line: string }[] = [
  { icon: "coral", tone: "var(--coral)", title: "It's a real coral", line: "A piece of staghorn coral on a coral tree in La Sagesse bay, grown with a licensed Grenadian partner. One per room: your party grows it together." },
  {
    icon: "sparkle",
    tone: "var(--gold)",
    title: "Your first green choice makes it yours",
    line: "Refill your bottle, keep your towels, snorkel with the reef team. Every one after grows it, and everyone's together bring fish and turtles back.",
  },
  { icon: "turtle", tone: "var(--cyan)", title: "Then it goes on the reef", line: "When it's big enough, it's planted on the reef. If it doesn't make it, we'll tell you, and plant another." },
];

/** How it works, in three cards: swipe or tap through. */
export function HowItWorks({ stay, onDone }: { stay: Stay; onDone: () => void }) {
  useShot({ kind: "coral", tag: stay.tag });
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const last = at === HOW.length - 1;
  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduced() ? "auto" : "smooth" });
  };
  return (
    <section className="g-paper g-paper-low g-intro g-how" aria-roledescription="carousel" aria-label="How it works">
      <div
        className="g-how-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        {HOW.map((h, i) => (
          <article key={h.title} className="g-how-card" style={tone(h.tone)} aria-roledescription="slide" aria-label={`${i + 1} of ${HOW.length}`}>
            <span className="g-how-icon" aria-hidden="true">
              <Icon name={h.icon} size={34} />
            </span>
            <h2 className="g-title">{h.title}</h2>
            <p className="g-how-line">{h.line}</p>
          </article>
        ))}
      </div>
      <div className="g-how-foot">
        <div className="g-dots" aria-hidden="true">
          {HOW.map((h, i) => (
            <span key={h.title} className={i === at ? "is-on" : ""} />
          ))}
        </div>
        <Button onClick={() => (last ? onDone() : goTo(at + 1))}>{last ? "Name your coral" : "Next"}</Button>
      </div>
    </section>
  );
}

export function NameCoral({ stay, onDone }: { stay: Stay; onDone: () => void }) {
  useShot({ kind: "coral", tag: stay.tag });
  const { state } = useResort();
  // names other rooms' corals already have, so yours stands out on the reef screen
  const taken = state.stays.filter((s) => s.partyId !== stay.partyId && !s.checkedOut).map((s) => s.coralName ?? "");
  const names = suggestNames(stay.tag, taken);
  const [name, setName] = useState(stay.coralName ?? "");
  const typed = name && !names.includes(name) ? name : "";
  const ok = name.trim().length > 0;

  return (
    <form
      className="g-paper g-paper-low g-intro"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        updateMyStay({ coralName: name });
        onDone();
      }}
    >
      <p className="eyebrow">{tagLabel(stay.tag)} · reserved for your room</p>
      <h1 className="g-title">Name your coral</h1>
      <div className="g-chips" role="radiogroup" aria-label="Names">
        {names.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={name === n} className={`g-chip${name === n ? " is-on" : ""}`} onClick={() => setName(n)}>
            {n}
          </button>
        ))}
      </div>
      <label className="g-field">
        <span className="sr-only">Or type a name</span>
        <input value={typed} onChange={(e) => setName(e.target.value)} placeholder="Or type a name" maxLength={18} autoComplete="off" enterKeyHint="next" />
      </label>
      <p className="g-pick-label" id="colour-h">
        Its colour
      </p>
      <div className="g-colours" role="radiogroup" aria-labelledby="colour-h">
        {CORAL_COLOURS.map((c, i) => (
          <button
            key={c.name}
            type="button"
            role="radio"
            aria-checked={stay.coralColor === i}
            aria-label={c.name}
            title={c.name}
            className={`g-colour${stay.coralColor === i ? " is-on" : ""}`}
            style={{ background: c.css }}
            onClick={() => updateMyStay({ coralColor: i })}
          />
        ))}
      </div>
      <Button type="submit" wide disabled={!ok}>
        Next
      </Button>
    </form>
  );
}

const PACE_LOOK: Record<Pace, { icon: IconName; tone: string }> = {
  easy: { icon: "sun", tone: "var(--gold)" },
  some: { icon: "mask", tone: "var(--cyan)" },
  all: { icon: "sparkle", tone: "var(--coral)" },
};

export function PickPace({ stay, onDone }: { stay: Stay; onDone: () => void }) {
  useShot({ kind: "coral", tag: stay.tag });
  const [pace, setPace] = useState<Pace>(stay.pace);
  return (
    <div className="g-paper g-paper-low g-intro">
      <p className="eyebrow">{stay.coralName}</p>
      <h1 className="g-title">How much do you want to do?</h1>
      <div className="g-paces" role="radiogroup" aria-label="Pace">
        {PACES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={pace === p.id}
            className={`g-pace${pace === p.id ? " is-on" : ""}`}
            style={tone(PACE_LOOK[p.id].tone)}
            onClick={() => setPace(p.id)}
          >
            <span className="g-pace-icon" aria-hidden="true">
              <Icon name={PACE_LOOK[p.id].icon} size={24} />
            </span>
            <span className="g-pace-text">
              <span className="g-pace-title">{p.title}</span>
              <span className="g-pace-line">{p.line}</span>
            </span>
          </button>
        ))}
      </div>
      <Feel stay={stay} when="before" />
      <Button
        wide
        onClick={() => {
          updateMyStay({ pace });
          onDone();
        }}
      >
        Start
      </Button>
    </div>
  );
}
