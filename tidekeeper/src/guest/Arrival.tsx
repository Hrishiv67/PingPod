import { useEffect, useRef, useState } from "react";
import { PACES, suggestNames, type Pace } from "../lib/actions.ts";
import { useResort } from "../lib/live.ts";
import { updateMyStay, type Stay } from "../lib/store.ts";
import { advanceScroll, clamp01, smootherstep, type ScrollMotion } from "../reef3d/motion.ts";
import { Button, reduced } from "../components/ui.tsx";
import { tagLabel, useShot } from "./stage.ts";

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
          <h1 className="g-title g-dive-end">This one's yours.</h1>
        ) : (
          <header className={`g-dive-brand${started ? " is-gone" : ""}`}>
            <span className="g-brand">Six Senses</span>
            <span className="g-brand-place">La Sagesse · Grenada</span>
          </header>
        )}
        {end ? (
          <div className="g-dive-start g-dive-end">
            <Button onClick={onDone}>Name it</Button>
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

export function NameCoral({ stay, onDone }: { stay: Stay; onDone: () => void }) {
  useShot({ kind: "coral", tag: stay.tag });
  const { state } = useResort();
  const party = state.stays.filter((s) => s.partyId === stay.partyId && s.id !== stay.id).map((s) => s.coralName ?? "");
  const names = suggestNames(stay.tag, party);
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
      <p className="eyebrow">{tagLabel(stay.tag)}</p>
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
      <Button type="submit" wide disabled={!ok}>
        Next
      </Button>
    </form>
  );
}

export function PickPace({ stay, onDone }: { stay: Stay; onDone: () => void }) {
  useShot({ kind: "coral", tag: stay.tag });
  const [pace, setPace] = useState<Pace>(stay.pace);
  return (
    <div className="g-paper g-paper-low g-intro">
      <p className="eyebrow">{stay.coralName}</p>
      <h1 className="g-title">Your pace</h1>
      <div className="g-paces" role="radiogroup" aria-label="Pace">
        {PACES.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={pace === p.id} className={`g-pace${pace === p.id ? " is-on" : ""}`} onClick={() => setPace(p.id)}>
            <span className="g-pace-title">{p.title}</span>
            <span className="g-pace-line">{p.line}</span>
          </button>
        ))}
      </div>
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
