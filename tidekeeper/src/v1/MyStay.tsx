import { useState } from "react";
import { ACTION_BY_ID, LEVELS, RESORT, type Level } from "../lib/data.ts";
import { checkOut, stayLogs, sumSqft, updateMyStay, type Stay } from "../lib/demo.ts";
import { formatSqft, sqftInWords } from "../lib/impact.ts";
import { formatShortDate } from "../lib/tide.ts";
import { useStore } from "../lib/useStore.ts";
import { Link } from "../lib/router.tsx";
import { Button, Disclosure, Icon, Photo, Sheet } from "../components/ui.tsx";

const shellNo = (n: number) => String(n).padStart(4, "0");

/** The checkout card: what this stay added, made to be kept and shared. */
export function TideCard({ stay, total, actions }: { stay: Stay; total: number; actions: number }) {
  return (
    <article className="tidecard" aria-label="Your tide card">
      <Photo name="creek" credit="none" className="tidecard-photo" />
      <div className="tidecard-body">
        <p className="eyebrow">Your tide · {RESORT.property}</p>
        <p className="tidecard-shell">
          Shell No. <span className="figure-type">{shellNo(stay.shell)}</span>
        </p>
        <p className="tidecard-num num">
          {formatSqft(total)}
          <span> sq ft</span>
        </p>
        <p className="tidecard-words">
          of living oyster reef in Calibogue Sound, from {actions} thing{actions === 1 ? "" : "s"} you chose to do. That is {sqftInWords(total)}.
        </p>
        <p className="tidecard-foot">
          {formatShortDate(stay.arrived)} to {formatShortDate(stay.departs)} · {RESORT.brand}
        </p>
      </div>
    </article>
  );
}

export function MyStay({ stay }: { stay: Stay }) {
  const { state } = useStore();
  const [card, setCard] = useState(false);
  const [copied, setCopied] = useState(false);
  const logs = stayLogs(state, stay.id);
  const done = logs.filter((l) => l.status === "counted");
  const waiting = logs.filter((l) => l.status === "waiting");
  const total = sumSqft(done);
  const reefUrl = `${window.location.origin}/reef/${stay.shell}`;

  const share = async () => {
    const text = `I added ${formatSqft(total)} sq ft of oyster reef to Calibogue Sound during my stay at Six Senses South Carolina Islands.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My tide", text, url: reefUrl });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${reefUrl}`);
      setCopied(true);
    } catch {
      // the guest closed the share sheet
    }
  };

  return (
    <main className="screen stay">
      <header className="screen-head">
        <p className="eyebrow">My stay</p>
        <h1 className="screen-title">
          {stay.first} {stay.last}
        </h1>
        <p className="stay-facts">
          {stay.room} · <span className="nowrap">{formatShortDate(stay.arrived)} to {formatShortDate(stay.departs)}</span> ·{" "}
          <span className="nowrap">Shell No. {shellNo(stay.shell)}</span>
        </p>
      </header>

      <section aria-labelledby="pace-h">
        <h2 id="pace-h" className="section-head">
          Your pace
        </h2>
        <div className="segmented" role="radiogroup" aria-labelledby="pace-h">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={stay.level === l.id}
              className={`seg${stay.level === l.id ? " is-on" : ""}`}
              onClick={() => updateMyStay({ level: l.id as Level })}
            >
              {l.title}
            </button>
          ))}
        </div>
        <p className="section-note">{LEVELS.find((l) => l.id === stay.level)?.line}</p>
      </section>

      <section aria-labelledby="done-h">
        <h2 id="done-h" className="section-head">
          What you have done
        </h2>
        {done.length === 0 && waiting.length === 0 ? (
          <p className="empty">Nothing yet. Your first mark goes on the reef from the Today tab.</p>
        ) : (
          <ul className="ledger">
            {done.map((l) => (
              <li key={l.id}>
                <span>{ACTION_BY_ID[l.actionId]?.title}</span>
                <span className="num">+{formatSqft((l.bushels * 10) / 3)} sq ft</span>
              </li>
            ))}
            {waiting.map((l) => (
              <li key={l.id} className="ledger-wait">
                <span>{ACTION_BY_ID[l.actionId]?.title}</span>
                <span>Waiting for your Tide Host</span>
              </li>
            ))}
            <li className="ledger-total">
              <span>Your stay</span>
              <span className="num">{formatSqft(total)} sq ft</span>
            </li>
          </ul>
        )}
      </section>

      <section aria-labelledby="leave-h" className="leaving">
        <h2 id="leave-h" className="section-head">
          {stay.checkedOut ? "Your tide" : "When you leave"}
        </h2>
        {stay.checkedOut ? (
          <>
            <p className="section-note">Your shell goes into the water at the next low-tide build. Follow it on your reef page.</p>
            <div className="stack">
              <Button wide onClick={() => setCard(true)}>
                Open my tide card
              </Button>
              <Link to={`/reef/${stay.shell}`} className="btn btn-secondary btn-wide">
                My reef page
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="section-note">At checkout you get a card with what your stay added, and a page that follows your shell after you go home.</p>
            <Button
              wide
              onClick={() => {
                checkOut();
                setCard(true);
              }}
            >
              Check out and get my card
            </Button>
          </>
        )}
      </section>

      <footer className="stay-foot">
        <p className="eyebrow">Demo views</p>
        <nav className="demo-links" aria-label="Demo views">
          <Link to="/lobby">Lobby screen</Link>
          <Link to="/staff">Tide Host</Link>
          <Link to="/card">Room card</Link>
          <Link to="/styleguide">Styleguide</Link>
        </nav>
        <Disclosure />
      </footer>

      <Sheet open={card} onClose={() => setCard(false)} label="Your tide card" tall>
        <TideCard stay={stay} total={total} actions={done.length} />
        <div className="stack card-actions">
          <Button wide onClick={share}>
            <Icon name="share" size={20} />
            Share my tide
          </Button>
          {copied && <p className="fine">Link copied.</p>}
          <Link to={`/reef/${stay.shell}`} className="btn btn-secondary btn-wide">
            Follow my shell
          </Link>
        </div>
      </Sheet>
    </main>
  );
}
