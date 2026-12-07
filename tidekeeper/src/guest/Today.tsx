import { useState } from "react";
import { cardFor, stageOf, STAGES, stationByCode, type Action } from "../lib/actions.ts";
import { useNow, useResort } from "../lib/live.ts";
import { cancel, imGoing, pointsOf, todayFor, type Stay, type Suggestion } from "../lib/store.ts";
import { ACTION_PHOTO, PHOTOS } from "../lib/places.ts";
import { Button, Icon, Sheet } from "../components/ui.tsx";
import { tagLabel, useShot } from "./stage.ts";
import { iconOf, toneStyle } from "./look.ts";
import { ProofSheet } from "./Proof.tsx";
import { hostFirst, ScanSheet } from "./Scan.tsx";

const READY = STAGES[STAGES.length - 1].at;

/** Your coral's name over the reef, and how far it is from going onto the reef. */
export function CoralHead({ stay }: { stay: Stay }) {
  const { state } = useResort();
  const points = pointsOf(state, stay.id);
  const stage = stageOf(points);
  return (
    <header className="g-coral-head">
      <span className="g-tag">{tagLabel(stay.tag)}</span>
      <h1 className="g-coral-name">{stay.coralName}</h1>
      <div className="g-grow">
        <div className="meter" role="progressbar" aria-label="Growth" aria-valuemin={0} aria-valuemax={READY} aria-valuenow={Math.min(points, READY)}>
          <div className="meter-fill" style={{ transform: `scaleX(${Math.min(1, points / READY)})` }} />
        </div>
        <p className="g-grow-line">
          <strong>{stage.name}</strong>
          {stage.next && (
            <>
              {" "}
              · {stage.next.left} more to {stage.next.name}
            </>
          )}
        </p>
      </div>
    </header>
  );
}

/** A real photo where the thing to do is a real place; otherwise its icon on its colour. */
function Tile({ action }: { action: Action }) {
  const key = ACTION_PHOTO[action.id];
  const [broken, setBroken] = useState(false);
  return (
    <span className={`t-tile${key && !broken ? " has-photo" : ""}`} aria-hidden="true">
      {key && !broken ? (
        <img src={PHOTOS[key].thumb} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
      ) : (
        <Icon name={iconOf(action)} size={28} />
      )}
    </span>
  );
}

type Open = (a: Action) => void;

function Card({ s, onPhoto, onScan }: { s: Suggestion; onPhoto: Open; onScan: Open }) {
  const { state } = useResort();
  const { action: a, log } = s;
  const card = cardFor(a.id);
  let act;
  switch (log?.status) {
    case "grown":
      act = (
        <span className="t-state is-grown">
          <Icon name="check" size={18} /> Grew
        </span>
      );
      break;
    case "sent":
      act = <span className="t-state is-wait">Checking</span>;
      break;
    case "going":
      act = (
        <span className="t-state is-wait">
          {a.session ? "Going" : "Checking"}
          <button type="button" className="t-x" onClick={() => cancel(log.id)} aria-label={`Take back ${a.title}`}>
            <Icon name="close" size={16} />
          </button>
        </span>
      );
      break;
    case "retake":
      act = (
        <Button kind="tone" onClick={() => onPhoto(a)}>
          <Icon name="camera" size={18} /> Retake
        </Button>
      );
      break;
    default:
      act =
        a.proof === "photo" ? (
          <Button kind="tone" onClick={() => onPhoto(a)}>
            <Icon name="camera" size={18} /> Snap
          </Button>
        ) : a.proof === "scan" || card ? (
          <Button kind="tone" onClick={() => onScan(a)}>
            <Icon name="qr" size={18} /> {card ? "Scan card" : "Scan"}
          </Button>
        ) : (
          <Button kind="tone" onClick={() => imGoing(a.id)}>
            Keep them
          </Button>
        );
  }
  const checker = log?.status === "grown" && log.hostId ? state.hosts.find((h) => h.id === log.hostId) : undefined;
  const line =
    log?.status === "retake"
      ? log.reason
      : checker
        ? `${checker.name.split(" ")[0]}${checker.id === "h-rooms" ? " from Housekeeping" : ""} checked`
        : log?.status === "grown" && log.station && stationByCode(log.station)
          ? `Refilled at ${stationByCode(log.station)!.name}`
          : a.session
          ? `${s.note}${card ? ` · with ${hostFirst(state, card.hostId)}` : ""}`
          : log?.status === "going"
            ? `${a.by} checks`
            : a.how;
  const done = log?.status === "grown";
  return (
    <li className={`t-card${done ? " is-done" : ""}`} style={toneStyle(a)}>
      <Tile action={a} />
      <div className="t-text">
        <p className="t-title">{a.title}</p>
        <p className={`t-line${log?.status === "retake" ? " is-retake" : ""}`}>
          <span className="t-plus" aria-label={`grows it ${a.growth}`}>
            +{a.growth}
          </span>
          {line}
        </p>
      </div>
      <div className="t-act">{act}</div>
    </li>
  );
}

export function Cards({ list, onPhoto, onScan }: { list: Suggestion[]; onPhoto: Open; onScan: Open }) {
  return (
    <ul className="t-cards">
      {list.map((s) => (
        <Card key={s.action.id} s={s} onPhoto={onPhoto} onScan={onScan} />
      ))}
    </ul>
  );
}

export function Today({ stay }: { stay: Stay }) {
  useShot({ kind: "coral", tag: stay.tag });
  const { state } = useResort();
  const now = useNow();
  const { today, more } = todayFor(state, stay, now);
  const [photo, setPhoto] = useState<Action | null>(null);
  // the scan sheet: open for a water station (action null) or an outing's card
  const [scan, setScan] = useState<{ action: Action | null } | null>(null);
  const openScan = (a: Action) => setScan({ action: a.proof === "scan" ? null : a });
  const [showMore, setShowMore] = useState(false);
  const photoLog = photo ? [...today, ...more].find((s) => s.action.id === photo.id)?.log : undefined;
  const done = today.filter((s) => s.log?.status === "grown").length;
  const fromMore = (open: () => void) => {
    setShowMore(false);
    open();
  };

  return (
    <main className="g-screen g-today">
      <CoralHead stay={stay} />
      <section className="g-paper" aria-labelledby="today-h">
        <div className="t-head">
          <h2 id="today-h" className="t-h">
            Today
          </h2>
          <span className="t-count">
            {done} of {today.length} done
          </span>
        </div>
        <Cards list={today} onPhoto={setPhoto} onScan={openScan} />
        <Button kind="secondary" wide className="t-more" onClick={() => setShowMore(true)}>
          More things to do
        </Button>
      </section>
      <Sheet open={showMore} onClose={() => setShowMore(false)} title="More things to do" tall>
        <Cards list={more} onPhoto={(a) => fromMore(() => setPhoto(a))} onScan={(a) => fromMore(() => openScan(a))} />
      </Sheet>
      <ProofSheet action={photo} log={photoLog} onClose={() => setPhoto(null)} />
      <ScanSheet open={!!scan} action={scan?.action} onClose={() => setScan(null)} />
    </main>
  );
}
