import { useState } from "react";
import { stageOf, type Action } from "../lib/actions.ts";
import { useNow, useResort } from "../lib/live.ts";
import { cancel, imGoing, pointsOf, todayFor, type Stay, type Suggestion } from "../lib/store.ts";
import { ACTION_PHOTO, PHOTOS } from "../lib/places.ts";
import { Button, Icon, Sheet, type IconName } from "../components/ui.tsx";
import { tagLabel, useShot } from "./stage.ts";
import { ProofSheet } from "./Proof.tsx";

export function CoralHead({ stay }: { stay: Stay }) {
  const { state } = useResort();
  const stage = stageOf(pointsOf(state, stay.id));
  return (
    <header className="g-coral-head">
      <p className="eyebrow">{tagLabel(stay.tag)}</p>
      <h1 className="g-coral-name">{stay.coralName}</h1>
      <p className="g-coral-stage">
        {stage.name}
        {stage.next && (
          <span className="g-coral-next">
            {" "}
            · {stage.next.left} more to {stage.next.name}
          </span>
        )}
      </p>
    </header>
  );
}

const ACTION_ICON: Record<string, IconName> = { refill: "bottle", towels: "towel", sunscreen: "sun", plate: "plate", "earth-lab": "leaf" };

/** A real photo where the action is a real place; a drawn icon for habits. */
function Tile({ action }: { action: Action }) {
  const key = ACTION_PHOTO[action.id];
  return (
    <span className="g-tile" aria-hidden="true">
      {key ? <img src={PHOTOS[key].thumb} alt="" loading="lazy" decoding="async" /> : <Icon name={ACTION_ICON[action.id] ?? "coral"} size={24} />}
    </span>
  );
}

function Row({ s, primary, onProof }: { s: Suggestion; primary: boolean; onProof: (a: Action) => void }) {
  const { action: a, log, note } = s;
  let act;
  switch (log?.status) {
    case "grown":
      act = (
        <span className="g-row-state is-grown">
          <Icon name="check" size={18} /> Grew
        </span>
      );
      break;
    case "sent":
      act = <span className="g-row-state is-wait">Checking</span>;
      break;
    case "going":
      act = (
        <span className="g-row-state is-wait">
          Going
          <button type="button" className="icon-btn g-row-x" onClick={() => cancel(log.id)} aria-label={`Not going to ${a.title}`}>
            <Icon name="close" size={18} />
          </button>
        </span>
      );
      break;
    case "retake":
      act = <Button onClick={() => onProof(a)}>Retake</Button>;
      break;
    default:
      act =
        a.proof === "photo" ? (
          <Button kind={primary ? "primary" : "secondary"} onClick={() => onProof(a)}>
            <Icon name="camera" size={18} /> I did this
          </Button>
        ) : (
          <Button kind={primary ? "primary" : "secondary"} onClick={() => imGoing(a.id)}>
            I'm going
          </Button>
        );
  }
  const line = log?.status === "retake" ? log.reason : note;
  return (
    <li className={`g-row${log?.status === "grown" ? " is-done" : ""}`}>
      <Tile action={a} />
      <div className="g-row-text">
        <p className="g-row-title">{a.title}</p>
        {line && <p className={`g-row-note${log?.status === "retake" ? " is-retake" : ""}`}>{line}</p>}
      </div>
      <div className="g-row-act">{act}</div>
    </li>
  );
}

export function Rows({ list, onProof, primaryFirst = true }: { list: Suggestion[]; onProof: (a: Action) => void; primaryFirst?: boolean }) {
  const first = primaryFirst ? list.findIndex((s) => !s.log) : -1;
  return (
    <ul className="g-rows">
      {list.map((s, i) => (
        <Row key={s.action.id} s={s} primary={i === first} onProof={onProof} />
      ))}
    </ul>
  );
}

export function Today({ stay }: { stay: Stay }) {
  useShot({ kind: "coral", tag: stay.tag });
  const { state } = useResort();
  const now = useNow();
  const { today, more } = todayFor(state, stay, now);
  const [proof, setProof] = useState<Action | null>(null);
  const [showMore, setShowMore] = useState(false);
  const proofLog = proof ? [...today, ...more].find((s) => s.action.id === proof.id)?.log : undefined;

  return (
    <main className="g-screen g-today">
      <CoralHead stay={stay} />
      <section className="g-paper" aria-labelledby="today-h">
        <h2 id="today-h" className="g-label">
          Today
        </h2>
        <Rows list={today} onProof={setProof} />
        <button type="button" className="link g-more" onClick={() => setShowMore(true)}>
          More
        </button>
      </section>
      <Sheet open={showMore} onClose={() => setShowMore(false)} title="More" tall>
        <Rows
          list={more}
          primaryFirst={false}
          onProof={(a) => {
            setShowMore(false);
            setProof(a);
          }}
        />
      </Sheet>
      <ProofSheet action={proof} log={proofLog} onClose={() => setProof(null)} />
    </main>
  );
}
