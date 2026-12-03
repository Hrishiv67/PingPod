import { useEffect, useMemo } from "react";
import "../styles/lobby.css";
import { DONE_LINE, RESORT } from "../lib/data.ts";
import { counted, seasonSqft, simulateOne, sumSqft, weekLogs } from "../lib/demo.ts";
import { formatSqft, progress, sqftInWords } from "../lib/impact.ts";
import { ago, formatDate, formatDay, formatTime, nextLow, tideLevel, tideRising } from "../lib/tide.ts";
import { useNightTheme, useNow, useStore } from "../lib/useStore.ts";
import { useQr, useTitle, useWakeLock } from "../lib/hooks.ts";
import { CountUp, Photo, Wordmark } from "../components/ui.tsx";
import { ReefMap } from "../components/ReefMap.tsx";
import { useMarks } from "../guest/parts.tsx";
import { Meter } from "../guest/ReefTab.tsx";

// The lobby wall screen. Nobody touches it: the reef fills in as guests act,
// the tide rises and falls with the real clock, and a QR code invites the next guest.

const shellNo = (n: number) => String(n).padStart(4, "0");

export function Lobby() {
  const { state } = useStore();
  const now = useNow(15_000);
  const night = useNightTheme();
  useWakeLock();
  const rising = tideRising(now);
  useTitle("Lobby · Tidekeeper · Six Senses South Carolina Islands");

  const marks = useMarks(state, null);
  const newest = marks.length ? marks[marks.length - 1].id : undefined;
  const week = sumSqft(weekLogs(state, now));
  const season = seasonSqft(state);
  const goal = state.season.weekGoalSqft;
  const qr = useQr(`${window.location.origin}/`);

  // Other guests, somewhere on the island. Staff can switch this off under Demo.
  useEffect(() => {
    if (!state.settings.simulate) return;
    let timer = 0;
    const next = () => {
      timer = window.setTimeout(() => {
        simulateOne();
        next();
      }, 8_000 + Math.random() * 6_000);
    };
    next();
    return () => window.clearTimeout(timer);
  }, [state.settings.simulate]);

  const feed = useMemo(() => {
    const byId = new Map(state.stays.map((s) => [s.id, s]));
    return counted(state)
      .slice()
      .sort((a, b) => (b.resolvedAt ?? b.at) - (a.resolvedAt ?? a.at))
      .slice(0, 4)
      .map((l) => ({ log: l, stay: byId.get(l.stayId) }));
  }, [state]);

  const pct = Math.round(progress(week, goal) * 100);

  return (
    <main className="lobby">
      <Photo name="pier" className="lobby-photo" eager />

      <section className="lobby-main">
        <header className="lobby-head">
          <Wordmark />
          <div className="lobby-clock">
            <p className="lobby-time num">{formatTime(now)}</p>
            <p>
              {formatDay(now)}, {formatDate(now)}
            </p>
            <p>
              Tide {rising ? "coming in" : "going out"} · low water {formatTime(nextLow(now))}
            </p>
            {night && <p className="lobby-night">Turtle night · lights out until 6 am</p>}
          </div>
        </header>

        <div className="lobby-body">
          <figure className="lobby-chart">
            <ReefMap marks={marks} baseMarks={state.season.baseMarks} tide={tideLevel(now)} newestId={newest} />
            <figcaption>
              <span>{RESORT.reefName}</span>
              <span className="num">{(state.season.baseMarks + marks.length).toLocaleString("en-US")} marks, one for every thing a guest has done</span>
            </figcaption>
          </figure>

          <aside className="lobby-figures">
            <p className="eyebrow">This week, everyone together</p>
            <p className="lobby-big">
              <CountUp value={week} format={formatSqft} duration={1200} />
              <span>sq ft of reef</span>
            </p>
            <Meter value={week} goal={goal} label="This week's shared goal" />
            <p className="lobby-note">
              {pct >= 100 ? "This week's shared goal is reached. Everything from here is extra." : `${pct}% of this week's shared goal of ${formatSqft(goal)} sq ft.`}
            </p>
            <div className="lobby-season">
              <p className="eyebrow">This season</p>
              <p className="lobby-mid num">
                {formatSqft(season)} <span>of {formatSqft(state.season.goalSqft)} sq ft</span>
              </p>
              <p className="lobby-note">So far, {sqftInWords(season)} of living shoreline.</p>
            </div>
          </aside>
        </div>

        <footer className="lobby-foot">
          <div className="lobby-feed-wrap">
            <p className="eyebrow">Just now on the reef</p>
            {feed.length === 0 && <p className="lobby-empty">The first mark of the day is still to come.</p>}
            <ol className="lobby-feed" aria-live="polite">
              {feed.map(({ log, stay }) => (
                <li key={log.id}>
                  <span className="lobby-who">
                    {stay?.first ?? "A guest"}
                    {stay && <span className="num"> · No. {shellNo(stay.shell)}</span>}
                  </span>
                  <span className="lobby-what">{DONE_LINE[log.actionId] ?? "added to the reef"}</span>
                  <span className="lobby-when">{ago(log.resolvedAt ?? log.at, now)}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="lobby-join">
            {qr ? <img src={qr} alt="QR code: open Tidekeeper on your phone" /> : <span className="lobby-qr-blank" />}
            <div>
              <p className="lobby-join-title">Add your mark</p>
              <p>Point your phone camera at the code. No app to download, no account.</p>
            </div>
          </div>
        </footer>
      </section>
    </main>
  );
}
