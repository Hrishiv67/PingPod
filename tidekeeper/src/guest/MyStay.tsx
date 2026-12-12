import { useEffect, useState } from "react";
import { loadCoralPage } from "../after/load.ts";
import { ACTION_BY_ID, cardFor, PACES, STAGES, stageOf, SYSTEMS, type Action } from "../lib/actions.ts";
import { useResort } from "../lib/live.ts";
import { checkOut, pointsOf, stayLogs, updateMyStay, type Log, type State, type Stay } from "../lib/store.ts";
import { hostFirst } from "./Scan.tsx";
import { Link } from "../lib/router.tsx";
import { Button, Sheet } from "../components/ui.tsx";
import { tagLabel, useShot } from "./stage.ts";
import { Feel } from "./Feel.tsx";
import { CoralHead } from "./Today.tsx";

/** what proved it: the water station, the host's card, or the system that counted it */
function proofOf(state: State, a: Action, log: Log): string {
  if (a.proof === "scan") return "Water station";
  if (a.proof === "card") return `${hostFirst(state, log.hostId ?? cardFor(a.id)?.hostId)}'s card`;
  return a.via ? SYSTEMS[a.via].name : "Counted";
}

/**
 * The reef receipt: every good thing that grew your coral, and what proved each one.
 * Nothing on it was self-reported.
 */
function Receipt({ state, stay }: { state: State; stay: Stay }) {
  const rows = new Map<string, { a: Action; n: number; proof: string }>();
  for (const l of stayLogs(state, stay.id)) {
    const a = ACTION_BY_ID[l.actionId];
    if (!a || l.status !== "grown") continue;
    const row = rows.get(a.id);
    if (row) row.n += 1;
    else rows.set(a.id, { a, n: 1, proof: proofOf(state, a, l) });
  }
  if (!rows.size) return null;
  const said = (done: string) => (done.charAt(0).toUpperCase() + done.slice(1)).replace(" their ", " your ");
  return (
    <section className="g-receipt" aria-labelledby="receipt-h">
      <h2 id="receipt-h" className="g-receipt-head">
        How you earned {stay.coralName}
      </h2>
      <ul>
        {[...rows.values()].map(({ a, n, proof }) => (
          <li key={a.id}>
            <span className="g-receipt-what">
              {said(a.done)}
              {n > 1 ? ` ×${n}` : ""}
            </span>
            <span className="g-receipt-proof">{proof}</span>
          </li>
        ))}
      </ul>
      <p className="g-receipt-foot">Paid for by the Regenerative Impact Fund</p>
    </section>
  );
}

/** Your coral's card, your pace, and checking out. */
export function MyStay({ stay }: { stay: Stay }) {
  const { state } = useResort();
  const out = !!stay.checkedOut;
  useShot(out ? { kind: "shot", name: "outplant" } : { kind: "coral", tag: stay.tag });
  const [confirm, setConfirm] = useState(false);
  const stage = stageOf(pointsOf(state, stay.id));
  useEffect(() => {
    void loadCoralPage().catch(() => {});
  }, []);

  return (
    <main className="g-screen g-stay">
      <CoralHead stay={stay} />
      <section className="g-paper">
        {!out && (
          <ol className="g-stages" aria-label="Stages">
            {STAGES.map((s, i) => (
              <li key={s.name} className={i < stage.index ? "is-past" : i === stage.index ? "is-now" : ""} aria-current={i === stage.index ? "step" : undefined}>
                <span className="g-stage-dot" aria-hidden="true" />
                <span className="g-stage-name">{s.name}</span>
              </li>
            ))}
          </ol>
        )}

        {out ? (
          <div className="g-out">
            <Receipt state={state} stay={stay} />
            <Link to={`/coral/${stay.tag}`} className="btn btn-primary btn-wide">
              Follow {stay.coralName}
            </Link>
          </div>
        ) : null}

        {!out && (
          <>
            <h2 className="g-label">Pace</h2>
            <div className="g-seg" role="radiogroup" aria-label="Pace">
              {PACES.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={stay.pace === p.id} className={stay.pace === p.id ? "is-on" : ""} onClick={() => updateMyStay({ pace: p.id })}>
                  {p.title}
                </button>
              ))}
            </div>
            <div className="g-stay-foot">
              <p className="fine">
                {stay.first} {stay.last} · {stay.room} · {tagLabel(stay.tag)}
              </p>
              <Button kind="secondary" wide onClick={() => setConfirm(true)}>
                Check out
              </Button>
            </div>
          </>
        )}
      </section>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Check out?">
        <div className="g-proof">
          <p>{stay.coralName} stays in the nursery until it's ready, then goes onto the reef.</p>
          <Feel stay={stay} when="after" />
          <label className="g-check">
            <input type="checkbox" checked={!!stay.emailOptIn} onChange={(e) => updateMyStay({ emailOptIn: e.target.checked })} />
            <span>Email me {stay.coralName}&rsquo;s photo each month</span>
          </label>
          <Button
            wide
            onClick={() => {
              setConfirm(false);
              checkOut();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            Check out
          </Button>
        </div>
      </Sheet>
    </main>
  );
}
