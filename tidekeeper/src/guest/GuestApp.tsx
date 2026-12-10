import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { coralGrowth, stageOf, UNLOCKS } from "../lib/actions.ts";
import { useRounds, useNight, useNow, useResort } from "../lib/live.ts";
import { oneEach, pointsOf, reefNow, scanCode, startStay, type State } from "../lib/store.ts";
import { Link, navigate } from "../lib/router.tsx";
import { keyed } from "../lib/mode.ts";
import { Icon, type IconName } from "../components/ui.tsx";
import { sceneMode } from "../reef3d/support.ts";
import { shotFor, type PickInfo, type ReefShot } from "../reef3d/shot.ts";
import { FieldCard } from "../components/FieldCard.tsx";
import { StageContext, type StageApi } from "./stage.ts";
import { Dive, HowItWorks, NameCoral, PickPace } from "./Arrival.tsx";
import { Today } from "./Today.tsx";
import { Reef } from "./Reef.tsx";
import { MyStay } from "./MyStay.tsx";
import { scanMessage } from "./Scan.tsx";

// The guest's phone. The room card's QR opens it; the reef is always behind the screen,
// and each screen tells it what to frame.

const ReefView = lazy(() => import("../reef3d/ReefView.tsx"));
const INTRO_KEY = keyed("tidekeeper-intro-v3");
type Intro = "dive" | "how" | "name" | "pace" | "done";

function readIntro(id: string | undefined): Intro {
  if (!id) return "dive";
  try {
    const saved = JSON.parse(localStorage.getItem(INTRO_KEY) ?? "null");
    if (saved?.id === id) return saved.step;
  } catch {
    // ignore
  }
  return "dive";
}

function saveIntro(id: string, step: Intro) {
  try {
    localStorage.setItem(INTRO_KEY, JSON.stringify({ id, step }));
  } catch {
    // private mode: the intro shows again next time
  }
}

/** Who hangs in the nursery: your room's coral first (the best-lit slot), then every other room's here. */
function sceneCorals(state: State, me: string | null) {
  const mine = me ? state.stays.find((s) => s.id === me) : undefined;
  const others = state.stays.filter((s) => !s.checkedOut && s.coralName && s.partyId !== mine?.partyId).sort((a, b) => a.tag - b.tag);
  return oneEach([...(mine ? [mine] : []), ...others])
    .slice(0, 120)
    .map((s) => ({ tag: s.tag, seed: s.coralSeed, tint: s.coralColor ?? 0, growth: coralGrowth(pointsOf(state, s.id)) }));
}

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Today", icon: "today" },
  { to: "/reef", label: "Reef", icon: "coral" },
  { to: "/stay", label: "My stay", icon: "stay" },
];

function Tabs({ path }: { path: string }) {
  return (
    <nav className="g-tabs" aria-label="Main">
      {TABS.map((t) => {
        const on = path === t.to;
        return (
          <Link key={t.to} to={t.to} className={`g-tab${on ? " is-on" : ""}`} aria-current={on ? "page" : undefined}>
            <Icon name={t.icon} size={24} />
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Your coral grew: bubbles stream up past it and the growth pops out. */
function Burst({ plus }: { plus: number }) {
  const bubbles = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        left: 8 + ((i * 37) % 84),
        size: 6 + ((i * 13) % 16),
        delay: (i % 7) * 0.09 + (i % 3) * 0.05,
        dur: 1.6 + ((i * 7) % 10) / 10,
        drift: ((i * 29) % 40) - 20,
      })),
    [],
  );
  return (
    <div className="g-burst" aria-hidden="true">
      {bubbles.map((b, i) => (
        <span
          key={i}
          className="g-bubble"
          style={{ left: `${b.left}%`, width: b.size, height: b.size, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, ["--drift" as string]: `${b.drift}px` }}
        />
      ))}
      <span className="g-plus">+{plus}</span>
    </div>
  );
}

export function GuestApp({ path, scan }: { path: string; scan?: string }) {
  const { state, me } = useResort();
  const now = useNow(10_000);
  const night = useNight();
  const stay = me ? state.stays.find((s) => s.id === me) : undefined;
  const [intro, setIntro] = useState<Intro>(() => readIntro(stay?.id));
  const mode = useMemo(sceneMode, []);

  // opening the link is checking in: the stay (and its coral) starts here
  useEffect(() => {
    if (!stay) startStay();
  }, [stay]);
  useEffect(() => {
    if (stay) setIntro(readIntro(stay.id));
  }, [stay?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (step: Intro) => {
    if (stay) saveIntro(stay.id, step);
    setIntro(step);
    window.scrollTo({ top: 0 });
  };

  // the stage: one shot at a time, sometimes taken over by a moment
  const [shot, setShot] = useState<ReefShot>({ kind: "shot", name: "above" });
  const [moment, setMoment] = useState<ReefShot | null>(null);
  const [caption, setCaption] = useState<{ title: string; line?: string; plus?: number; id: number } | null>(null);
  const say = useCallback((title: string, line?: string, plus?: number) => setCaption({ title, line, plus, id: Date.now() }), []);
  useEffect(() => {
    if (!caption) return;
    const t = window.setTimeout(() => setCaption(null), caption.plus ? 4200 : 3800);
    return () => window.clearTimeout(t);
  }, [caption]);
  const api = useMemo<StageApi>(() => ({ setShot, say }), [say]);

  const corals = useMemo(() => sceneCorals(state, me), [state, me]);
  const reef = reefNow(state, now);
  const life = reef.life;

  // your coral grew: say so, with the stage it reached
  const mineLogs = stay ? state.logs.filter((l) => l.stayId === stay.id) : [];
  const waiting = mineLogs.some((l) => l.status === "going");
  useRounds(waiting);
  const seen = useRef<Map<string, string> | null>(null);
  const points = stay ? pointsOf(state, stay.id) : 0;
  useEffect(() => {
    const before = seen.current;
    seen.current = new Map(mineLogs.map((l) => [l.id, l.status]));
    if (!before || !stay?.coralName || intro !== "done") return;
    // approved, or scanned (a new log that's grown already)
    const grew = mineLogs.filter((l) => l.status === "grown" && before.get(l.id) !== "grown");
    if (!grew.length) return;
    const plus = grew.reduce((t, l) => t + l.growth, 0);
    const was = stageOf(points - plus);
    const is = stageOf(points);
    // the room's first good thing earns the coral the card reserved
    if (points - plus <= 0) say(`${stay.coralName} is yours!`, "Your first green choice earned it", plus);
    else say(is.index > was.index ? `${stay.coralName} is ${is.name.toLowerCase()}!` : `${stay.coralName} grew!`, is.next ? `${is.next.left} more to ${is.next.name}` : undefined, plus);
    if (path === "/") window.scrollTo({ top: 0, behavior: "smooth" });
  }, [mineLogs.map((l) => l.status).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  // sea life came back: the camera goes to meet it, then returns
  const lastLife = useRef<number | null>(null);
  useEffect(() => {
    const before = lastLife.current;
    lastLife.current = life;
    if (before === null || life <= before || intro !== "done") return;
    const u = UNLOCKS[life - 1];
    say(u.step === "spawning" ? "The corals are spawning" : `${u.name} is back`);
    setMoment({ kind: "follow", step: u.step });
    const t = window.setTimeout(() => setMoment(null), 8000);
    return () => window.clearTimeout(t);
  }, [life]); // eslint-disable-line react-hooks/exhaustive-deps

  // a water station's code or a host's card, opened from the phone's camera
  const scanned = useRef(false);
  useEffect(() => {
    if (!scan || !stay || scanned.current) return;
    scanned.current = true;
    const r = scanCode(scan);
    navigate("/", { replace: true });
    if (!r.ok) say(scanMessage(r));
  }, [scan, stay]); // eslint-disable-line react-hooks/exhaustive-deps

  // tap anything on the reef: the field guide says what it is, and the camera goes to it
  const [pick, setPick] = useState<PickInfo | null>(null);
  const onPick = useCallback(
    (p: PickInfo) => {
      setPick(p);
      if (intro !== "done") return;
      const s = shotFor(p);
      if (s) setMoment(s);
    },
    [intro],
  );
  const closePick = useCallback(() => {
    setPick(null);
    setMoment((m) => (m && (m.kind === "point" || (m.kind === "follow" && m.school !== undefined) || m.kind === "coral") ? null : m));
  }, []);
  useEffect(() => {
    if (!pick) return;
    const t = window.setTimeout(closePick, 12_000);
    return () => window.clearTimeout(t);
  }, [pick, closePick]);

  let screen = null;
  if (stay) {
    if (intro === "dive") screen = <Dive key="dive" onDone={() => go("how")} />;
    else if (intro === "how") screen = <HowItWorks key="how" stay={stay} onDone={() => go("name")} />;
    else if (intro === "name") screen = <NameCoral key="name" stay={stay} onDone={() => go("pace")} />;
    else if (intro === "pace") screen = <PickPace key="pace" stay={stay} onDone={() => go("done")} />;
    else if (path === "/reef") screen = <Reef key="reef" stay={stay} />;
    else if (path === "/stay") screen = <MyStay key="stay" stay={stay} />;
    else screen = <Today key="today" stay={stay} />;
  }

  return (
    <StageContext.Provider value={api}>
      <div className={`g-app${intro === "done" ? "" : " is-intro"}`}>
        <div className="g-stage">
          {mode === "poster" ? (
            <div className="g-poster" />
          ) : (
            <Suspense fallback={<div className="g-poster" />}>
              <ReefView corals={corals} mine={stay?.tag ?? null} life={life} year={reef.year} week={reef.week} night={night} shot={moment ?? shot} still={mode === "still"} onPick={onPick} look={path === "/reef" ? "free" : "swing"} />
            </Suspense>
          )}
          <div className="g-stage-shade" />
        </div>
        {caption?.plus && <Burst key={`b${caption.id}`} plus={caption.plus} />}
        {caption && (
          <div className={`g-caption${caption.plus ? " is-grew" : ""}`} key={caption.id} role="status">
            <p className="g-caption-title">{caption.title}</p>
            {caption.line && <p className="g-caption-line">{caption.line}</p>}
          </div>
        )}
        {pick && <FieldCard key={`${pick.id}-${pick.at.join()}`} pick={pick} me={me} onClose={closePick} className="g-field-card" />}
        {screen}
        {intro === "done" && <Tabs path={path} />}
      </div>
    </StageContext.Provider>
  );
}
