import { useEffect, useState } from "react";
import "../styles/reefnow.css";
import { RESORT } from "../lib/data.ts";
import { claimReturnPerk, recordReefVisit, seasonSqft, stayLogs, sumSqft } from "../lib/demo.ts";
import { formatSqft, sqftInWords } from "../lib/impact.ts";
import { formatShortDate, resortClock, tideLevel } from "../lib/tide.ts";
import { useNow, useStore } from "../lib/useStore.ts";
import { useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Disclosure, Photo, Wordmark } from "../components/ui.tsx";
import { ReefMap } from "../components/ReefMap.tsx";
import { useMarks } from "../guest/parts.tsx";
import { Meter } from "../guest/ReefTab.tsx";

// After the stay: a page that follows the guest's shell through the seasons,
// and gives them a reason to come back and see it.

const shellNo = (n: number) => String(n).padStart(4, "0");

const SEASONS = [
  {
    when: "This winter",
    title: "The shell rests",
    line: "Recycled shell sits out on dry land for months, so it is clean before it goes back in the water.",
  },
  {
    when: "Spring",
    title: "The build",
    line: "At a low-tide SCORE build, volunteers and Tide Hosts set the bagged shell along the marsh edge.",
  },
  {
    when: "Late spring to summer",
    title: "Spat settle",
    line: "Young oysters, called spat, drift for a few weeks, then settle on old shell for good.",
  },
  {
    when: "The years after",
    title: "A living reef",
    line: "The reef grows, filters the water around it and holds the marsh edge against the waves.",
  },
];

function seasonIndex(t: number): number {
  const { month } = resortClock(t);
  if (month === 12 || month <= 2) return 0;
  if (month <= 4) return 1;
  if (month <= 9) return 2;
  return 3;
}

export function ReefNow({ shell }: { shell: number }) {
  const { state } = useStore();
  const now = useNow();
  const stay = state.stays.find((s) => s.shell === shell);
  useTitle(`Shell No. ${shellNo(shell)} · Your reef now`);
  const perkKey = `tidekeeper-perk-${shell}`;
  const [saved, setSaved] = useState(() => {
    try {
      return localStorage.getItem(perkKey) === "1";
    } catch {
      return false;
    }
  });

  // Count one visit per browser session (a Six Senses KPI in the staff view).
  useEffect(() => {
    if (!stay) return;
    const key = `tidekeeper-visit-${shell}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // ignore
    }
    recordReefVisit();
  }, [shell, stay]);

  const marks = useMarks(state, stay?.id ?? null, stay?.podId);

  if (!stay) {
    return (
      <main className="notfound">
        <Wordmark />
        <h1 className="screen-title">We can't find Shell No. {shellNo(shell)}</h1>
        <p>Check the number on your tide card. If you have just checked out, it can take a moment to appear.</p>
        <Link to="/" className="btn btn-secondary">
          Back to the start
        </Link>
      </main>
    );
  }

  const mine = stayLogs(state, stay.id).filter((l) => l.status === "counted");
  const total = sumSqft(mine);
  const season = seasonSqft(state);
  const current = seasonIndex(now);

  return (
    <main className="reefnow">
      <header className="reefnow-hero">
        <Photo name="reef" eager className="reefnow-photo" />
        <div className="reefnow-hero-text">
          <Wordmark />
        </div>
      </header>

      <div className="reefnow-body">
        <section className="reefnow-intro">
          <p className="eyebrow">Your reef now</p>
          <h1 className="reefnow-title">
            Shell No. <span className="figure-type">{shellNo(stay.shell)}</span>
          </h1>
          <p className="lead">
            {total > 0 ? (
              <>
                {stay.first}, your stay added <strong className="num">{formatSqft(total)} sq ft</strong> to the {RESORT.reefName}: {sqftInWords(total)}{" "}
                of new reef, from {mine.length} thing{mine.length === 1 ? "" : "s"} you chose to do.
              </>
            ) : (
              <>{stay.first}, your shell is with the rest of the season's shell, waiting for the spring build.</>
            )}
          </p>
          <p className="fine">
            Stayed {formatShortDate(stay.arrived)} to {formatShortDate(stay.departs)}, {stay.room}
          </p>
        </section>

        <figure className="chart reefnow-chart">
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
          </figcaption>
        </figure>

        <section className="figure" aria-labelledby="season-h">
          <p id="season-h" className="eyebrow">
            The whole reef this season
          </p>
          <p className="figure-num num">
            {formatSqft(season)} <span>of {formatSqft(state.season.goalSqft)} sq ft</span>
          </p>
          <Meter value={season} goal={state.season.goalSqft} label="Season reef" />
          <p className="figure-note">Built by every guest who stayed, and the team who host them.</p>
        </section>

        <section aria-labelledby="next-h">
          <h2 id="next-h" className="section-head">
            What happens to your shell
          </h2>
          <ol className="timeline">
            {SEASONS.map((s, i) => (
              <li key={s.when} className={i === current ? "is-now" : i < current ? "is-past" : undefined}>
                <p className="timeline-when">
                  {s.when}
                  {i === current && <span> · now</span>}
                </p>
                <h3 className="timeline-title">{s.title}</h3>
                <p>{s.line}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="reefnow-return" aria-labelledby="return-h">
          <Photo name="pier" className="reefnow-return-photo" />
          <div className="reefnow-return-body">
            <h2 id="return-h" className="reefnow-return-title">
              Come back and see it
            </h2>
            {saved ? (
              <>
                <p>
                  Saved. When you book your next stay directly with us, mention Shell No. {shellNo(stay.shell)} and a Tide Host will walk you out to
                  your reef at low tide.
                </p>
                <p className="fine">We will also write when your shell goes into the water.</p>
              </>
            ) : (
              <>
                <p>Book your next stay directly and a Tide Host will walk you out to your reef at low tide, to see what has grown.</p>
                <Button
                  wide
                  onClick={() => {
                    claimReturnPerk();
                    try {
                      localStorage.setItem(perkKey, "1");
                    } catch {
                      // ignore
                    }
                    setSaved(true);
                  }}
                >
                  Save my return walk
                </Button>
              </>
            )}
          </div>
        </section>

        <footer className="reefnow-foot">
          <Disclosure />
        </footer>
      </div>
    </main>
  );
}
