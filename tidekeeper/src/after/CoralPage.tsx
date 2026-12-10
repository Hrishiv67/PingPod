import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { coralGrowth, stageOf } from "../lib/actions.ts";
import { formatDate, formatMonth, monthsBetween } from "../lib/clock.ts";
import { useNow, useResort } from "../lib/live.ts";
import { bookReturn, oneEach, PAST_GUEST, pointsOf, roomOf, recordCoralVisit, reefNow, returnKey, stayByTag } from "../lib/store.ts";
import { spotFor } from "../reef3d/siteMath.ts";
import { useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Disclosure, Photo } from "../components/ui.tsx";
import { sceneMode } from "../reef3d/support.ts";
import type { ReefShot } from "../reef3d/shot.ts";
import { tagLabel } from "../guest/stage.ts";

// After the stay: the guest's coral, grown by the months since they left. It keeps
// growing in the nursery until it's ready, then the marine team plants it on the reef.
// ?later=6 looks six months ahead (for the video).

const ReefView = lazy(() => import("../reef3d/ReefView.tsx"));
const MONTH = 30.44 * 86_400_000;
/** stage points a coral gains each month in the nursery after its guest leaves */
const PER_MONTH = 1;
const READY = 10;
/** a fragment needs months on the tree before it's planted, however much its guest did */
const MIN_NURSERY_MONTHS = 6;

export function coralLater(points: number, months: number) {
  const toReady = Math.max(MIN_NURSERY_MONTHS, Math.ceil((READY - points) / PER_MONTH));
  // planted a month after it's ready
  const plantedAfter = toReady + 1;
  return {
    points: Math.min(READY, points + months * PER_MONTH),
    planted: months >= plantedAfter,
    plantedAfter,
    readyIn: Math.max(0, toReady - months),
  };
}

export function CoralPage({ tag }: { tag: number }) {
  const { state, me } = useResort();
  const now = useNow();
  const stay = stayByTag(state, tag);
  useTitle(stay?.coralName ? `${stay.coralName} · ${tagLabel(tag)}` : tagLabel(tag));
  const mode = useMemo(sceneMode, []);
  const later = useMemo(() => Math.max(0, Math.min(36, Number(new URLSearchParams(window.location.search).get("later")) || 0)), []);
  const saveKey = returnKey(tag);
  const [saved, setSaved] = useState(() => {
    try {
      return localStorage.getItem(saveKey) === "1";
    } catch {
      return false;
    }
  });

  // one visit per browser session (a Six Senses number on the staff page)
  useEffect(() => {
    if (!stay) return;
    try {
      const k = `tidekeeper-visit-${tag}`;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch {
      // ignore
    }
    recordCoralVisit();
  }, [tag, !!stay]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.documentElement.classList.remove("night");
  }, []);

  if (!stay?.coralName) {
    return (
      <main className="notfound">
        <p className="eyebrow">Six Senses · La Sagesse</p>
        <h1 className="g-title">We can't find {tagLabel(tag)}</h1>
        <p>Check the number on your card.</p>
        <Link to="/" className="btn btn-secondary">
          Back to the start
        </Link>
      </main>
    );
  }

  const left = stay.checkedOut ?? now;
  const months = monthsBetween(left, now) + later;
  const atCheckout = pointsOf(state, stay.id);
  const c = coralLater(atCheckout, months);
  const stage = stageOf(c.points);
  // everything the room did grew it
  const room = roomOf(state, stay.id);
  const grownCount = state.logs.filter((l) => room.has(l.stayId) && l.status === "grown").length;
  // yours first (the best-lit slot), then the guests in the nursery now
  const corals = [
    { tag: stay.tag, seed: stay.coralSeed, tint: stay.coralColor ?? 0, growth: coralGrowth(c.points) },
    ...oneEach(state.stays.filter((s) => s.tag !== stay.tag && !s.checkedOut && s.coralName))
      .slice(0, 100)
      .map((s) => ({ tag: s.tag, seed: s.coralSeed, tint: s.coralColor ?? 0, growth: coralGrowth(pointsOf(state, s.id)) })),
  ];
  const reef = reefNow(state, now);
  // planted: its own colony on the restoration site, with its number on a tag beside it
  const shot: ReefShot = c.planted ? { kind: "planted", spot: spotFor(stay.tag, reef.year, PAST_GUEST.tag), tag: stay.tag } : { kind: "coral", tag: stay.tag };

  return (
    <div className="g-app a-page">
      <div className="g-stage">
        {mode === "poster" ? (
          <div className="g-poster" />
        ) : (
          <Suspense fallback={<div className="g-poster" />}>
            <ReefView corals={corals} mine={stay.tag} life={reef.life} year={reef.year} week={reef.week} night={0} shot={shot} still={mode === "still"} />
          </Suspense>
        )}
        <div className="g-stage-shade" />
      </div>

      <main className="g-screen">
        <header className="g-coral-head">
          {/* the guest who grew it, on their own phone: back into the app (the receipt, the reef) */}
          {me === stay.id && (
            <Link to="/stay" className="a-back">
              <span aria-hidden="true">‹</span> Back to my stay
            </Link>
          )}
          <p className="eyebrow">{tagLabel(stay.tag)}</p>
          <h1 className="g-coral-name">{stay.coralName}</h1>
          <p className="g-coral-stage">{c.planted ? "On the reef" : stage.name}</p>
        </header>

        <section className="g-paper">
          <p className="a-line">
            {c.planted
              ? `Planted on the reef at La Sagesse in ${formatMonth(left + c.plantedAfter * MONTH)}.`
              : c.readyIn > 0
                ? `Growing in our reef partner's nursery. Planted on the reef in about ${c.plantedAfter - months} months.`
                : "Ready for the reef. The marine team plants it this month."}
          </p>
          <p className="fine a-stay">
            {stay.first}, {formatDate(stay.arrived) === formatDate(left) ? formatDate(left) : `${formatDate(stay.arrived)} to ${formatDate(left)}`} · {grownCount} {grownCount === 1 ? "thing" : "things"} done
          </p>

          {/* what happens to the real coral, and where its photos come from */}
          <ol className="a-plan" aria-label={`What happens to ${stay.coralName}`}>
            <li className="is-done">
              <span className="a-plan-when">{formatMonth(left)}</span>
              <span>Tagged {tagLabel(stay.tag)} on a nursery tree in the bay</span>
            </li>
            <li className={c.planted ? "is-done" : "is-now"}>
              <span className="a-plan-when">Every month</span>
              <span>The reef team photographs its nursery tree on their cleaning dive, its tag marked</span>
            </li>
            <li className={c.planted ? "is-done" : ""}>
              <span className="a-plan-when">
                {c.planted ? "" : "About "}
                {formatMonth(left + c.plantedAfter * MONTH)}
              </span>
              <span>{c.planted ? "Planted on the reef, and photographed there" : "Planted on the reef. You get its photo."}</span>
            </li>
          </ol>

          <section className="a-return" aria-labelledby="return-h">
            <Photo name="split" className="a-return-photo" />
            <h2 id="return-h" className="g-title a-return-title">
              Come back and dive to see it
            </h2>
            {saved ? (
              <p>Saved. Mention {tagLabel(stay.tag)} when you book and a Reef Host takes you down to {stay.coralName}.</p>
            ) : (
              <>
                <p>Book direct and a Reef Host takes you down to {stay.coralName}.</p>
                <Button
                  wide
                  onClick={() => {
                    bookReturn();
                    try {
                      localStorage.setItem(saveKey, "1");
                    } catch {
                      // ignore
                    }
                    setSaved(true);
                  }}
                >
                  Plan a return
                </Button>
              </>
            )}
          </section>

          <footer className="a-foot">
            <Disclosure />
          </footer>
        </section>
      </main>
    </div>
  );
}
