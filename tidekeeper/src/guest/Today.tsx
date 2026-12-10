import { useState } from "react";
import { cardFor, stageOf, STAGES, stationByCode, SYSTEMS, type Action } from "../lib/actions.ts";
import { useNow, useResort } from "../lib/live.ts";
import { askFor, cancel, isEarned, pointsOf, todayFor, type State, type Stay, type Suggestion } from "../lib/store.ts";
import { ACTION_PHOTO, PHOTOS } from "../lib/places.ts";
import { Button, Icon, Sheet } from "../components/ui.tsx";
import { tagLabel, useShot } from "./stage.ts";
import { Link } from "../lib/router.tsx";
import { iconOf, toneStyle } from "./look.ts";
import { hostFirst, ScanSheet } from "./Scan.tsx";

const READY = STAGES[STAGES.length - 1].at;

/** Your coral's name over the reef, and how far it is from going onto the reef. */
export function CoralHead({ stay }: { stay: Stay }) {
  const { state } = useResort();
  const points = pointsOf(state, stay.id);
  const stage = stageOf(points);
  const earned = isEarned(state, stay.id);
  return (
    <header className="g-coral-head">
      <span className="g-tag">
        {tagLabel(stay.tag)}
        {earned ? " · yours" : " · reserved"}
      </span>
      <h1 className="g-coral-name">{stay.coralName}</h1>
      {!earned && <p className="g-grow-line">Your first green choice makes it yours.</p>}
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

/** How a thing was counted, said plainly: who or what knew. */
export function countedLine(state: State, a: Action, log: { hostId?: string; station?: string }): string {
  if (a.proof === "scan") {
    const st = log.station ? stationByCode(log.station) : undefined;
    return st ? `Refilled at ${st.name}` : "Counted at a water station";
  }
  if (a.proof === "card") return `${hostFirst(state, log.hostId ?? cardFor(a.id)?.hostId)} scanned you in`;
  const sys = a.via ? SYSTEMS[a.via] : undefined;
  const who = log.hostId ? state.hosts.find((h) => h.id === log.hostId)?.name.split(" ")[0] : undefined;
  return `${sys?.counted ?? "Counted"}${who ? `, ${who}` : ""}`;
}

type Open = (a: Action) => void;

function Card({ s, onScan }: { s: Suggestion; onScan: Open }) {
  const { state } = useResort();
  const { action: a, log } = s;
  const card = cardFor(a.id);
  let act;
  if (log?.status === "grown")
    act = (
      <span className="t-state is-grown">
        <Icon name="check" size={18} /> Grew
      </span>
    );
  else if (log?.status === "going")
    act = (
      <span className="t-state is-wait">
        On the list
        <button type="button" className="t-x" onClick={() => cancel(log.id)} aria-label={`Take back ${a.title}`}>
          <Icon name="close" size={16} />
        </button>
      </span>
    );
  else if (a.proof === "scan" || a.proof === "card")
    act = (
      <Button kind="tone" onClick={() => onScan(a)}>
        <Icon name="qr" size={18} /> {a.proof === "card" ? "Scan card" : "Scan"}
      </Button>
    );
  else if (a.ask)
    act = (
      <Button kind="tone" onClick={() => askFor(a.id)}>
        {a.ask}
      </Button>
    );
  else act = <span className="t-state is-auto">Counts itself</span>;
  const line =
    log?.status === "grown"
      ? countedLine(state, a, log)
      : log?.status === "going"
        ? "Housekeeping counts it on this morning's round"
        : a.session
          ? `${s.note}${card ? ` · with ${hostFirst(state, card.hostId)}` : ""}`
          : a.how;
  const done = log?.status === "grown";
  return (
    <li className={`t-card${done ? " is-done" : ""}`} style={toneStyle(a)}>
      <Tile action={a} />
      <div className="t-text">
        <p className="t-title">{a.title}</p>
        <p className="t-line">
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

export function Cards({ list, onScan }: { list: Suggestion[]; onScan: Open }) {
  return (
    <ul className="t-cards">
      {list.map((s) => (
        <Card key={s.action.id} s={s} onScan={onScan} />
      ))}
    </ul>
  );
}

export function Today({ stay }: { stay: Stay }) {
  useShot({ kind: "coral", tag: stay.tag });
  const { state } = useResort();
  const now = useNow();
  const { today, more } = todayFor(state, stay, now);
  // the scan sheet: open for a water station (action null) or an outing's card
  const [scan, setScan] = useState<{ action: Action | null } | null>(null);
  const openScan = (a: Action) => setScan({ action: a.proof === "scan" ? null : a });
  const [showMore, setShowMore] = useState(false);
  const done = today.filter((s) => s.log?.status === "grown").length;
  const fromMore = (open: () => void) => {
    setShowMore(false);
    open();
  };

  // checked out: nothing more to do here, but the receipt and the coral are a tap away
  if (stay.checkedOut) {
    return (
      <main className="g-screen g-today">
        <CoralHead stay={stay} />
        <section className="g-paper" aria-labelledby="today-h">
          <h2 id="today-h" className="t-h">
            Thanks for staying
          </h2>
          <p className="t-out">{stay.coralName ?? "Your coral"} keeps growing in the nursery. You'll get its photo once it's planted.</p>
          <div className="t-out-acts">
            <Link to={`/coral/${stay.tag}`} className="btn btn-primary btn-wide">
              Follow {stay.coralName ?? "your coral"}
            </Link>
            <Link to="/stay" className="btn btn-secondary btn-wide">
              See your receipt
            </Link>
          </div>
        </section>
      </main>
    );
  }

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
        <Cards list={today} onScan={openScan} />
        <Button kind="secondary" wide className="t-more" onClick={() => setShowMore(true)}>
          More things to do
        </Button>
      </section>
      <Sheet open={showMore} onClose={() => setShowMore(false)} title="More things to do" tall>
        <Cards list={more} onScan={(a) => fromMore(() => openScan(a))} />
      </Sheet>
      <ScanSheet open={!!scan} action={scan?.action} onClose={() => setScan(null)} />
    </main>
  );
}
