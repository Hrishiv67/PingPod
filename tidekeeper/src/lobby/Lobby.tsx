import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import "../styles/lobby.css";
import { coralGrowth, sourceOf, UNLOCKS } from "../lib/actions.ts";
import { ago, formatDay, formatTime } from "../lib/clock.ts";
import { useNight, useNow, useResort } from "../lib/live.ts";
import { feed, oneEach, pointsOf, reefNow, seaLife, simulateOne } from "../lib/store.ts";
import { lapseCaption, useTimelapse } from "../lib/timelapse.ts";
import { useQr, useTitle, useWakeLock } from "../lib/hooks.ts";
import { Icon, Wordmark } from "../components/ui.tsx";
import { sceneMode } from "../reef3d/support.ts";
import { shotFor, type PickInfo, type ReefShot, type TourStop } from "../reef3d/shot.ts";
import { FieldCard, HoverLabel } from "../components/FieldCard.tsx";
import { embed } from "../lib/mode.ts";

// The lobby screen. Nobody touches it: the camera drifts round the reef, cuts to a coral
// the moment one of its guest's good things is counted, and goes to meet sea life as it comes back.

const ReefView = lazy(() => import("../reef3d/ReefView.tsx"));
const HOLD = 15_000;
/**
 * In the studio the lobby is a set, not a screen: it holds still and keeps quiet (no
 * drift, no year playing out by itself, no cut to someone else's coral that grew), takes
 * no touches, and does only what the studio asks, when it asks.
 */
const studio = embed === "tv";

export function Lobby() {
  const { state, loaded: hasReef } = useResort();
  // whether the shared reef had loaded as of the last render: the jump when it first
  // arrives isn't news, so it doesn't get a moment
  const loaded = useRef(hasReef);
  // a reset seeds a whole new resort: a new week and new corals aren't news either
  const resort = state.parties[0]?.id ?? "";
  const lastResort = useRef(resort);
  const reseeded = resort !== lastResort.current;
  const now = useNow(15_000);
  const night = useNight();
  const mode = useMemo(sceneMode, []);
  useWakeLock();
  useTitle("Lobby · Six Senses La Sagesse");
  const qr = useQr(`${window.location.origin}/`);

  const corals = useMemo(
    () =>
      oneEach(state.stays.filter((s) => !s.checkedOut && s.coralName))
        .sort((a, b) => a.tag - b.tag)
        .slice(0, 120)
        .map((s) => ({ tag: s.tag, seed: s.coralSeed, tint: s.coralColor ?? 0, growth: coralGrowth(pointsOf(state, s.id)) })),
    [state],
  );
  const { reached, next } = seaLife(state, now);
  const reef = reefNow(state, now);
  // two lines, big enough to read from across the room (and on video)
  const latest = feed(state, 2);
  // now and then the year plays out on the restoration site
  const lapse = useTimelapse();
  const cap = lapse.p !== null ? lapseCaption(lapse.p, now, reef.planted) : null;

  // other guests, somewhere on the island (staff can switch this off under Demo)
  useEffect(() => {
    if (!state.settings.simulate || studio) return;
    let timer = 0;
    const go = () => {
      timer = window.setTimeout(() => {
        simulateOne();
        go();
      }, 7_000 + Math.random() * 5_000);
    };
    go();
    return () => window.clearTimeout(timer);
  }, [state.settings.simulate]);

  // the drift: wide reef, the trees, one guest's coral, whatever's back this week
  const [shot, setShot] = useState<ReefShot>({ kind: "shot", name: "reef" });
  const [moment, setMoment] = useState<{ shot: ReefShot; title: string; line?: string; id: number } | null>(null);
  const tags = useRef<number[]>([]);
  tags.current = corals.filter((c) => c.growth > 0.3).map((c) => c.tag);
  const life = useRef(reached);
  life.current = reached;
  // someone at the screen (in the studio, or a touch screen) tapped something on the reef
  const [pick, setPick] = useState<{ info: PickInfo; shot: ReefShot | null } | null>(null);
  const [hover, setHover] = useState<{ info: PickInfo; at: { x: number; y: number } } | null>(null);
  // the studio frames the reef itself for some beats, and can hide the screen's type
  const [studioShot, setStudioShot] = useState<ReefShot | null>(null);
  const busy = useRef(false);
  busy.current = lapse.running || !!moment || !!pick || !!studioShot;
  const startLapse = useRef(lapse.start);
  startLapse.current = () => {
    // the year takes the screen: whatever moment was on gives way
    setMoment(null);
    lapse.start();
  };
  const stopLapse = useRef(lapse.stop);
  stopLapse.current = lapse.stop;
  const lapsing = useRef(false);
  lapsing.current = lapse.running;
  // the studio's guest: while the phone is over the lobby, their coral gets its moment
  const watching = useRef<string | null>(null);
  useEffect(() => {
    if (studio) return;
    let i = 0;
    const id = window.setInterval(() => {
      if (busy.current) return;
      i++;
      // every eighth turn, the year on the restoration site
      if (i % 8 === 0) {
        startLapse.current();
        return;
      }
      const pool: ReefShot[] = [{ kind: "shot", name: "reef" }, { kind: "shot", name: "nursery" }, { kind: "shot", name: "outplant" }];
      const t = tags.current[Math.floor(Math.random() * tags.current.length)];
      if (t !== undefined) pool.push({ kind: "coral", tag: t });
      if (life.current > 0) pool.push({ kind: "follow", step: UNLOCKS[Math.floor(Math.random() * life.current)].step });
      setShot(pool[i % pool.length]);
    }, HOLD);
    return () => window.clearInterval(id);
  }, []);
  // the studio's tour of the reef: the camera goes to each thing in turn and its card opens
  // (sea life that isn't back this week is skipped); a click of your own ends it
  const [touch, setTouch] = useState(!studio);
  const tourTimer = useRef(0);
  // a card the tour opened stays up until the step changes (a tap of your own still times out)
  const touring = useRef(false);
  const tour = useRef((stops: TourStop[] | null) => {
    window.clearTimeout(tourTimer.current);
    touring.current = !!stops;
    if (!stops) return;
    const back = (s: TourStop) => {
      const u = UNLOCKS.findIndex((x) => x.step === s.info?.swimmer);
      return u < 0 || u < life.current;
    };
    const live = stops.filter(back);
    const step = (n: number) => {
      const s = live[n];
      if (!s) return;
      setMoment(null);
      if (s.info) setPick({ info: { ...s.info, at: [n, 0, 0] }, shot: s.shot });
      else {
        setPick(null);
        setStudioShot(s.shot);
      }
      if (n + 1 < live.length) tourTimer.current = window.setTimeout(() => step(n + 1), s.ms);
    };
    step(0);
  });
  useEffect(() => () => window.clearTimeout(tourTimer.current), []);
  useEffect(() => {
    if (!embed) return;
    // each step frames the screen afresh: whatever moment was on gives way
    const api = {
      shot: (s: ReefShot | null) => {
        tour.current(null);
        setPick(null);
        setMoment(null);
        setStudioShot(s);
      },
      clean: (on: boolean) => {
        setMoment(null);
        document.documentElement.classList.toggle("is-clean", on);
      },
      lapse: () => startLapse.current(),
      stopLapse: () => stopLapse.current(),
      watch: (stayId: string | null) => {
        watching.current = stayId;
      },
      tour: (stops: TourStop[] | null) => tour.current(stops),
      /** let the mouse pick things on the reef (and name what it's over) */
      touch: (on: boolean) => {
        setTouch(on);
        document.documentElement.classList.toggle("is-touch", on);
        if (!on) setHover(null);
      },
    };
    (window as unknown as { __tk?: typeof api }).__tk = api;
  }, []);
  // staff can start it from the Demo tab, or press Y on the lobby's keyboard
  useEffect(() => {
    if (studio) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "y" || e.key === "Y") startLapse.current();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  // the host who checked it gets the credit, on the big screen
  // staff are named only if they chose to be
  const checkedBy = (hostId?: string) => {
    const h = state.hosts.find((x) => x.id === hostId);
    return h?.optIn ? h.name.split(" ")[0] : undefined;
  };
  // what counted it: a host's card, a water station, housekeeping's round, a till
  const credit = (log: { hostId?: string; actionId: string; station?: string }) => {
    const src = sourceOf(log.actionId, log.station);
    const by = checkedBy(log.hostId);
    if (src.startsWith("Host card")) return by ? `${by}'s card` : "Host card";
    if (src.startsWith("Water station")) return "Water station";
    if (src.startsWith("Housekeeping")) return by ? `Housekeeping · ${by}` : "Housekeeping";
    return src;
  };

  // a public screen names corals, never guests: "Refilled a bottle", not "Ana refilled a bottle"
  const did = (done: string) => done.charAt(0).toUpperCase() + done.slice(1);

  // a coral just grew: cut to it
  const newest = latest[0]?.log.id;
  const seen = useRef<string | undefined>(newest);
  useEffect(() => {
    if (!newest || newest === seen.current) return;
    seen.current = newest;
    // the first load of the shared reef, a reset, or the year playing out: the feed updates, quietly
    if (!loaded.current || reseeded || lapsing.current) return;
    const { stay, action, log, first } = latest[0];
    // in the studio, only the guest on camera
    if (studio && stay.id !== watching.current) return;
    setMoment({ shot: { kind: "coral", tag: stay.tag }, title: `${stay.coralName} ${first ? "was earned" : "grew"}`, line: `${did(action.done)} · ${credit(log)}`, id: Date.now() });
  }, [newest]); // eslint-disable-line react-hooks/exhaustive-deps

  // sea life came back: go and meet it
  const lastLife = useRef(reached);
  useEffect(() => {
    const before = lastLife.current;
    lastLife.current = reached;
    if (reached <= before || !loaded.current || reseeded || lapsing.current) return;
    const u = UNLOCKS[reached - 1];
    setMoment({
      shot: { kind: "follow", step: u.step },
      title: u.step === "spawning" ? "The corals are spawning" : `${u.name} is back`,
      line: "Brought back by this week's guests",
      id: Date.now(),
    });
  }, [reached]);

  useEffect(() => {
    loaded.current = hasReef;
    lastResort.current = resort;
  });

  // a tap holds the camera on what was tapped for a while, then the drift carries on
  useEffect(() => {
    if (!pick || touring.current) return;
    const t = window.setTimeout(() => setPick(null), 20_000);
    return () => window.clearTimeout(t);
  }, [pick]);

  useEffect(() => {
    if (!moment) return;
    const t = window.setTimeout(() => setMoment(null), moment.shot.kind === "follow" ? 12_000 : 7_000);
    return () => window.clearTimeout(t);
  }, [moment]);

  return (
    <main className="lobby">
      <div className="lobby-stage">
        {mode === "poster" ? (
          <div className="g-poster" />
        ) : (
          <Suspense fallback={<div className="g-poster" />}>
            <ReefView
              corals={corals}
              mine={null}
              life={reached}
              year={reef.year}
              week={reef.week}
              night={night}
              shot={lapse.running ? { kind: "timelapse", progress: lapse.progress } : (moment?.shot ?? pick?.shot ?? studioShot ?? shot)}
              still={mode === "still"}
              look="free"
              onPick={
                touch
                  ? (info) => {
                      tour.current(null);
                      setMoment(null);
                      setPick({ info, shot: shotFor(info) });
                    }
                  : undefined
              }
              onHover={touch ? (info, at) => setHover(info ? { info, at } : null) : undefined}
            />
          </Suspense>
        )}
        <div className="lobby-shade" />
      </div>

      <header className="lobby-head">
        <Wordmark invert />
        <p className="lobby-clock">
          <span className="lobby-time num">{formatTime(now)}</span>
          <span>{formatDay(now)}</span>
        </p>
      </header>

      {cap && (
        <div className="lobby-moment lobby-lapse" role="status">
          <p className="lobby-lapse-tag">Simulated: the pilot&rsquo;s 300 corals, planted over a year</p>
          <p className="lobby-moment-title">{cap.month}</p>
          <p className="lobby-moment-line">
            <span className="num">{cap.planted}</span> corals planted on the reef this year
          </p>
        </div>
      )}

      {pick && !moment && !cap && <FieldCard key={pick.info.at.join()} pick={pick.info} onClose={() => setPick(null)} className="lobby-field" />}
      {hover && <HoverLabel pick={hover.info} at={hover.at} />}

      {moment && (
        <div className="lobby-moment" key={moment.id} role="status">
          <p className="lobby-moment-title">{moment.title}</p>
          {moment.line && <p className="lobby-moment-line">{moment.line}</p>}
        </div>
      )}

      <footer className="lobby-foot">
        <section className="lobby-life" aria-labelledby="lobby-life-h">
          <h2 id="lobby-life-h" className="lobby-label">
            Back this week
          </h2>
          <ol className="lobby-track">
            {UNLOCKS.map((u, i) => (
              <li key={u.step} className={i < reached ? "is-back" : i === reached ? "is-next" : ""}>
                <span className="lobby-dot" aria-hidden="true">
                  {i < reached && <Icon name="check" size={14} />}
                </span>
                <span>{u.name}</span>
              </li>
            ))}
          </ol>
          {next && (
            <p className="lobby-next">
              <span className="num">{next.left}</span>{" "}
              {next.name === "Coral spawning" ? "more until the corals spawn" : `more to bring back the ${next.name.toLowerCase()}`}
            </p>
          )}
        </section>

        <section className="lobby-year" aria-labelledby="lobby-year-h">
          <h2 id="lobby-year-h" className="lobby-label">
            The pilot
          </h2>
          <p className="lobby-year-n">
            <span className="num">{reef.planted}</span>
          </p>
          <p className="lobby-year-line">of 300 corals planted · demo data</p>
        </section>

        <section className="lobby-feed-wrap" aria-labelledby="lobby-feed-h">
          <h2 id="lobby-feed-h" className="lobby-label">
            Just now
          </h2>
          <ol className="lobby-feed" aria-live="polite">
            {latest.map(({ log, stay, action, first }) => (
              <li key={log.id}>
                <span className="lobby-who">
                  {stay.coralName} {first ? "was earned" : "grew"}
                </span>
                <span className="lobby-what">
                  {did(action.done)}
                  {" · "}
                  {credit(log)} · {ago(log.resolvedAt ?? log.at, now)}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="lobby-join">
          {qr ? <img src={qr} alt="QR code to open the app on your phone" /> : <span className="lobby-qr-blank" />}
          <p className="lobby-join-title">Earn your room&rsquo;s coral</p>
        </section>
      </footer>
    </main>
  );
}
