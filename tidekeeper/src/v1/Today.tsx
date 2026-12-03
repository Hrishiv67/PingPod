import { useState } from "react";
import { stayLogs, suggestionsFor, sumSqft, turtleNight, type Log, type Stay } from "../lib/demo.ts";
import { formatSqft, sqftInWords } from "../lib/impact.ts";
import { formatTime, nextLow, partOfDay, tideRising } from "../lib/tide.ts";
import { useNow, useStore } from "../lib/useStore.ts";
import { Link } from "../lib/router.tsx";
import { Button, CountUp, Icon, Sheet } from "../components/ui.tsx";
import { ActionRow, HowWeCount, MarkMoment } from "./parts.tsx";

export function TideLine({ now, night }: { now: number; night: boolean }) {
  const rising = tideRising(now);
  return (
    <p className="tideline">
      <Icon name={rising ? "tide-up" : "tide-down"} size={18} />
      <span>
        Tide {rising ? "coming in" : "going out"} · low water <span className="num nowrap">{formatTime(nextLow(now))}</span>
      </span>
      {night && <span className="tideline-night">Turtle night: lights out until 6 am</span>}
    </p>
  );
}

export function Today({ stay }: { stay: Stay }) {
  const { state, me } = useStore();
  const now = useNow();
  const night = turtleNight(state, now);
  const [moment, setMoment] = useState<Log | null>(null);
  const [more, setMore] = useState(false);
  const [counting, setCounting] = useState(false);
  const { today, more: rest } = suggestionsFor(state, stay, now);
  const mine = stayLogs(state, stay.id).filter((l) => l.status === "counted");
  const total = sumSqft(mine);
  const firstOpen = today.findIndex((s) => !s.log);
  const greeting = { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" }[partOfDay(now)];
  const allDone = firstOpen === -1;

  const counted = (l: Log) => {
    setMore(false);
    setMoment(l);
  };

  return (
    <main className="screen today">
      <header className="screen-head">
        <p className="eyebrow">Six Senses · South Carolina Islands</p>
        <h1 className="screen-title">
          {greeting}, {stay.first}.
        </h1>
        <TideLine now={now} night={night} />
      </header>

      <section className="total" aria-labelledby="total-h">
        <h2 id="total-h" className="eyebrow">
          Your stay so far
        </h2>
        <p className="total-num">
          <CountUp value={total} format={formatSqft} />
          <span className="total-unit">sq ft of reef</span>
        </p>
        <p className="total-words">
          {total > 0 ? `That is ${sqftInWords(total)}.` : "Your first mark goes on the reef with your first choice below."}{" "}
          <Link to="/reef" className="link">
            See it on the reef
          </Link>
        </p>
      </section>

      <section aria-labelledby="today-h">
        <h2 id="today-h" className="section-head">
          {allDone ? "Done for today" : "Today"}
        </h2>
        {allDone && <p className="section-note">Thank you. Anything more is a bonus; it all counts.</p>}
        <ul className="arows">
          {today.map((s, i) => (
            <ActionRow key={s.action.id} s={s} primary={i === firstOpen} onCounted={counted} />
          ))}
        </ul>
        <div className="row-links">
          <Button kind="quiet" onClick={() => setMore(true)}>
            More ways to help
            <Icon name="chevron" size={18} />
          </Button>
          <Button kind="quiet" onClick={() => setCounting(true)}>
            How we count
            <Icon name="info" size={18} />
          </Button>
        </div>
      </section>

      <Sheet open={more} onClose={() => setMore(false)} title="More ways to help" tall>
        <ul className="arows">
          {rest.map((s) => (
            <ActionRow key={s.action.id} s={s} primary={false} onCounted={counted} />
          ))}
        </ul>
      </Sheet>
      <HowWeCount open={counting} onClose={() => setCounting(false)} />
      <MarkMoment log={moment} state={state} myId={me} podId={stay.podId} now={now} onClose={() => setMoment(null)} />
    </main>
  );
}
