import { useState, type CSSProperties } from "react";
import { stageOf, UNLOCKS, YEAR_GOAL } from "../lib/actions.ts";
import { useNow, useResort } from "../lib/live.ts";
import { partyOf, pointsOf, reefNow, seaLife, weekTotal, type Stay } from "../lib/store.ts";
import { lapseCaption, useTimelapse } from "../lib/timelapse.ts";
import type { ReefShot } from "../reef3d/shot.ts";
import { Icon, type IconName } from "../components/ui.tsx";
import { useShot } from "./stage.ts";
import { CORAL_COLOURS } from "./look.ts";

const LIFE: Record<string, { icon: IconName; tone: string }> = {
  tang: { icon: "fish", tone: "var(--cyan)" },
  parrot: { icon: "fish", tone: "var(--lime)" },
  turtle: { icon: "turtle", tone: "var(--gold)" },
  ray: { icon: "ray", tone: "var(--violet)" },
  spawning: { icon: "sparkle", tone: "var(--coral)" },
};

/** The whole reef: the sea life everyone has brought back this week, and your party's corals. */
export function Reef({ stay }: { stay: Stay }) {
  const { state } = useResort();
  const now = useNow();
  const [focus, setFocus] = useState<ReefShot>({ kind: "shot", name: "reef" });
  const lapse = useTimelapse(() => setFocus({ kind: "shot", name: "outplant" }));
  useShot(lapse.running ? { kind: "timelapse", progress: lapse.progress } : focus);
  const { reached, next } = seaLife(state, now);
  const { planted } = reefNow(state, now);
  const cap = lapse.p !== null ? lapseCaption(lapse.p, now, planted) : null;
  const total = weekTotal(state, now);
  const from = reached ? UNLOCKS[reached - 1].at : 0;
  const to = UNLOCKS[reached]?.at ?? from;
  const party = partyOf(state, stay.partyId);
  const on = (s: ReefShot) => JSON.stringify(s) === JSON.stringify(focus);
  const toggle = (s: ReefShot) => setFocus(on(s) ? { kind: "shot", name: "reef" } : s);

  return (
    <main className="g-screen g-reef">
      <section className="g-paper" aria-labelledby="week-h">
        <section className="r-year" aria-labelledby="year-h">
          <div className="t-head">
            <h2 id="year-h" className="t-h">
              This year
            </h2>
            <span className="t-count">
              {planted} of {YEAR_GOAL}
            </span>
          </div>
          <p className="r-year-line" aria-live="polite">
            {cap ? (
              <>
                <strong>{cap.month}</strong> · <span className="num">{cap.planted}</span> corals planted
              </>
            ) : (
              <>
                <strong className="num">{planted}</strong> corals grown on the trees and planted on the reef since January. Fish move in; parrotfish keep the algae off.
              </>
            )}
          </p>
          <div className="meter" aria-hidden="true">
            <div className="meter-fill" style={{ transform: `scaleX(${(cap ? cap.planted : planted) / YEAR_GOAL})` }} />
          </div>
          <button type="button" className="btn btn-secondary r-year-go" onClick={() => (lapse.running ? lapse.stop() : lapse.start())} aria-pressed={lapse.running}>
            <Icon name={lapse.running ? "check" : "sparkle"} size={20} />
            {lapse.running ? "Back to now" : "Watch it build"}
          </button>
        </section>

        <div className="t-head">
          <h2 id="week-h" className="t-h">
            Back this week
          </h2>
          <span className="t-count">
            {reached} of {UNLOCKS.length}
          </span>
        </div>
        {next ? (
          <div className="r-next">
            <p>
              <strong className="num">{next.left}</strong> more good things from anyone at La Sagesse{" "}
              {next.name === "Coral spawning" ? "and the corals spawn." : `bring back the ${next.name.toLowerCase()}.`}
            </p>
            <div className="meter" aria-hidden="true">
              <div className="meter-fill" style={{ transform: `scaleX(${Math.min(1, (total - from) / Math.max(1, to - from))})` }} />
            </div>
          </div>
        ) : (
          <p className="r-next">Everything's back. The corals spawn tonight.</p>
        )}

        <ul className="r-life">
          {UNLOCKS.map((u, i) => {
            const back = i < reached;
            const shot: ReefShot = { kind: "follow", step: u.step };
            const look = LIFE[u.step];
            return (
              <li key={u.step}>
                <button
                  type="button"
                  className={`r-card${back ? " is-back" : i === reached ? " is-next" : ""}${back && on(shot) ? " is-on" : ""}`}
                  style={{ "--tone": look.tone } as CSSProperties}
                  disabled={!back}
                  aria-pressed={back ? on(shot) : undefined}
                  onClick={() => toggle(shot)}
                >
                  <span className="r-icon" aria-hidden="true">
                    <Icon name={look.icon} size={26} />
                  </span>
                  <span className="r-name">{u.name}</span>
                  <span className="r-state">{back ? (on(shot) ? "Watching" : "Back · see it") : i === reached ? "Next" : "Not yet"}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <h2 className="g-label">Your room&rsquo;s coral</h2>
        <ul className="r-party">
          <li>
            <button type="button" className={`r-coral${on({ kind: "coral", tag: stay.tag }) ? " is-on" : ""}`} aria-pressed={on({ kind: "coral", tag: stay.tag })} onClick={() => toggle({ kind: "coral", tag: stay.tag })}>
              <span className="r-dot" style={{ background: CORAL_COLOURS[stay.coralColor ?? 0]?.css }} aria-hidden="true" />
              <span className="r-coral-name">{stay.coralName ?? "Not named yet"}</span>
              <span className="r-coral-who">
                {stageOf(pointsOf(state, stay.id)).name} · grown by{" "}
                {party.map((p) => `${p.id === stay.id ? "you" : p.first} (${state.logs.filter((l) => l.stayId === p.id && l.status === "grown").length})`).join(", ")}
              </span>
            </button>
          </li>
        </ul>
      </section>
    </main>
  );
}
