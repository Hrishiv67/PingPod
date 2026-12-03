import { useState } from "react";
import { ACTION_BY_ID, PACES, STAGES, stageOf } from "../lib/actions.ts";
import { formatDay } from "../lib/clock.ts";
import { useResort } from "../lib/live.ts";
import { photoSrc } from "../lib/photos.ts";
import { checkOut, pointsOf, stayLogs, updateMyStay, type Stay } from "../lib/store.ts";
import { Link } from "../lib/router.tsx";
import { Button, Sheet } from "../components/ui.tsx";
import { tagLabel, useShot } from "./stage.ts";
import { CoralHead } from "./Today.tsx";

const STATUS: Record<string, string> = { sent: "Checking", grown: "Grew", retake: "Retake", going: "Going", "not-today": "Not today" };

/** Your coral's card, your proofs, your pace, and checking out. */
export function MyStay({ stay }: { stay: Stay }) {
  const { state } = useResort();
  const out = !!stay.checkedOut;
  useShot(out ? { kind: "shot", name: "outplant" } : { kind: "coral", tag: stay.tag });
  const [confirm, setConfirm] = useState(false);
  const stage = stageOf(pointsOf(state, stay.id));
  const photos = stayLogs(state, stay.id).filter((l) => l.photoId);

  return (
    <main className="g-screen g-stay">
      <CoralHead stay={stay} />
      <section className="g-paper">
        <ol className="g-stages" aria-label="Stages">
          {STAGES.map((s, i) => (
            <li key={s.name} className={i < stage.index ? "is-past" : i === stage.index ? "is-now" : ""} aria-current={i === stage.index ? "step" : undefined}>
              <span className="g-stage-dot" aria-hidden="true" />
              <span className="g-stage-name">{s.name}</span>
            </li>
          ))}
        </ol>

        {out ? (
          <div className="g-out">
            <p className="g-out-line">
              {stage.index >= 4 ? `${stay.coralName} is ready for the reef.` : `${stay.coralName} keeps growing in the nursery.`} The marine team plants it here.
            </p>
            <Link to={`/coral/${stay.tag}`} className="btn btn-primary btn-wide">
              Follow {stay.coralName}
            </Link>
          </div>
        ) : null}

        {photos.length > 0 && (
          <>
            <h2 className="g-label">Your photos</h2>
            <ul className="g-photos">
              {photos.map((l) => {
                const src = photoSrc(l.photoId);
                return (
                  <li key={l.id} className={`g-photo is-${l.status}`}>
                    {src ? <img src={src} alt={ACTION_BY_ID[l.actionId]?.title ?? ""} loading="lazy" /> : <span className="g-photo-gone" />}
                    <span className="g-photo-meta">
                      <span>{ACTION_BY_ID[l.actionId]?.title}</span>
                      <span>
                        {formatDay(l.at)} · {STATUS[l.status]}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}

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
