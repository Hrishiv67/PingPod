import { useState } from "react";
import { RESORT } from "../lib/data.ts";
import { podSqft, podStays, seasonSqft, stayLogs, sumSqft, turtleNight, weekLogs, type Stay } from "../lib/demo.ts";
import { formatSqft, progress, sqftInWords } from "../lib/impact.ts";
import { tideLevel } from "../lib/tide.ts";
import { useNow, useStore } from "../lib/useStore.ts";
import { Button, Icon, Photo } from "../components/ui.tsx";
import { ReefMap } from "../components/ReefMap.tsx";
import { HowWeCount, useMarks } from "./parts.tsx";
import { TideLine } from "./Today.tsx";

export function Meter({ value, goal, label }: { value: number; goal: number; label: string }) {
  const p = progress(value, goal);
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.round(value)} aria-label={label}>
      <span className="meter-fill" style={{ transform: `scaleX(${p})` }} />
    </div>
  );
}

export function ReefTab({ stay }: { stay: Stay }) {
  const { state, me } = useStore();
  const now = useNow();
  const [counting, setCounting] = useState(false);
  const marks = useMarks(state, me, stay.podId);
  const season = seasonSqft(state);
  const week = sumSqft(weekLogs(state, now));
  const party = podStays(state, stay.podId);
  const partyTotal = podSqft(state, stay.podId);
  const pod = state.pods.find((p) => p.id === stay.podId);

  return (
    <main className="screen reef">
      <header className="screen-head">
        <p className="eyebrow">{RESORT.reefWhere}</p>
        <h1 className="screen-title">The reef</h1>
        <TideLine now={now} night={turtleNight(state, now)} />
      </header>

      <figure className="chart">
        <ReefMap marks={marks} baseMarks={state.season.baseMarks} tide={tideLevel(now)} />
        <figcaption className="legend">
          <span>
            <i className="key key-mine" /> Yours
          </span>
          <span>
            <i className="key key-pod" /> Your party
          </span>
          <span>
            <i className="key key-guest" /> Other guests
          </span>
          <span>
            <i className="key key-old" /> Before you arrived
          </span>
        </figcaption>
      </figure>

      <section className="figures">
        <div className="figure">
          <p className="eyebrow">Everyone this week</p>
          <p className="figure-num num">
            {formatSqft(week)} <span>of {formatSqft(state.season.weekGoalSqft)} sq ft</span>
          </p>
          <Meter value={week} goal={state.season.weekGoalSqft} label="This week's shared goal" />
          <p className="figure-note">A goal everyone staying this week shares. No rankings.</p>
        </div>
        <div className="figure">
          <p className="eyebrow">This season's reef</p>
          <p className="figure-num num">
            {formatSqft(season)} <span>of {formatSqft(state.season.goalSqft)} sq ft</span>
          </p>
          <Meter value={season} goal={state.season.goalSqft} label="Season reef" />
          <p className="figure-note">So far, {sqftInWords(season)}.</p>
        </div>
      </section>

      <section className="party" aria-labelledby="party-h">
        <h2 id="party-h" className="section-head">
          {pod?.name ?? "Your party"}
        </h2>
        <ul className="party-list">
          {party.map((p) => {
            const t = sumSqft(stayLogs(state, p.id).filter((l) => l.status === "counted"));
            return (
              <li key={p.id}>
                <span>
                  {p.first}
                  {p.id === me ? " (you)" : ""}
                </span>
                <span className="num">{formatSqft(t)} sq ft</span>
              </li>
            );
          })}
          <li className="party-total">
            <span>Together</span>
            <span className="num">{formatSqft(partyTotal)} sq ft</span>
          </li>
        </ul>
      </section>

      <section className="reef-photo">
        <Photo name="reef" />
        <p className="caption">What a living reef looks like at low water. Young oysters, called spat, settle on old shell and grow on it.</p>
      </section>

      <div className="row-links">
        <Button kind="quiet" onClick={() => setCounting(true)}>
          How we count
          <Icon name="info" size={18} />
        </Button>
      </div>
      <HowWeCount open={counting} onClose={() => setCounting(false)} />
    </main>
  );
}
