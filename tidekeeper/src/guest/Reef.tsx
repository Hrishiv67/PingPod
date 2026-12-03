import { useState } from "react";
import { stageOf, UNLOCKS } from "../lib/actions.ts";
import { useNow, useResort } from "../lib/live.ts";
import { partyOf, pointsOf, seaLife, type Stay } from "../lib/store.ts";
import type { ReefShot } from "../reef3d/ReefView.tsx";
import { Icon } from "../components/ui.tsx";
import { useShot } from "./stage.ts";

/** The whole reef, the sea life back this week, and your party's corals. */
export function Reef({ stay }: { stay: Stay }) {
  const { state } = useResort();
  const now = useNow();
  const [focus, setFocus] = useState<ReefShot>({ kind: "shot", name: "reef" });
  useShot(focus);
  const { reached, next } = seaLife(state, now);
  const party = partyOf(state, stay.partyId);
  const on = (s: ReefShot) => JSON.stringify(s) === JSON.stringify(focus);

  return (
    <main className="g-screen g-reef">
      <section className="g-paper" aria-labelledby="week-h">
        <h2 id="week-h" className="g-label">
          This week
        </h2>
        <ol className="g-life">
          {UNLOCKS.map((u, i) => {
            const back = i < reached;
            const shot: ReefShot = { kind: "follow", step: u.step };
            return (
              <li key={u.step} className={`g-life-step${back ? " is-back" : i === reached ? " is-next" : ""}`}>
                <button type="button" disabled={!back} aria-pressed={back ? on(shot) : undefined} onClick={() => setFocus(on(shot) ? { kind: "shot", name: "reef" } : shot)}>
                  <span className="g-life-dot" aria-hidden="true">
                    {back && <Icon name="check" size={14} />}
                  </span>
                  <span className="g-life-name">{u.name}</span>
                  {i === reached && next && <span className="g-life-left">{next.left} to go</span>}
                </button>
              </li>
            );
          })}
        </ol>

        <h2 className="g-label">Your party</h2>
        <ul className="g-party">
          {party.map((p) => {
            const shot: ReefShot = { kind: "coral", tag: p.tag };
            return (
              <li key={p.id}>
                <button type="button" className={`g-party-row${on(shot) ? " is-on" : ""}`} aria-pressed={on(shot)} onClick={() => setFocus(on(shot) ? { kind: "shot", name: "reef" } : shot)}>
                  <span className="g-party-name">{p.coralName ?? "Not named yet"}</span>
                  <span className="g-party-who">
                    {p.id === stay.id ? "You" : p.first} · {stageOf(pointsOf(state, p.id)).name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
