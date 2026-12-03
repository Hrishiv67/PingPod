import { lazy, Suspense, useMemo, useState } from "react";
import "../styles/styleguide.css";
import { PACES, STAGES, type Pace } from "../lib/actions.ts";
import { useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { PHOTOS } from "../lib/places.ts";
import { Button, Icon, Photo, Wordmark, type IconName } from "../components/ui.tsx";
import { sceneMode } from "../reef3d/support.ts";
import type { ReefShot } from "../reef3d/ReefView.tsx";
import type { ShotName } from "../reef3d/camera.ts";

// The rules, written down, with the pieces in their states.

const ReefView = lazy(() => import("../reef3d/ReefView.tsx"));

const SWATCHES = [
  { name: "Paper", v: "--paper", hex: "#F7F4EF", use: "Sheets over the reef" },
  { name: "Ink", v: "--ink", hex: "#1F1D1B", use: "Text, selected states" },
  { name: "Grey", v: "--ink-2", hex: "#5D5E5E", use: "Brand grey. Secondary lines only" },
  { name: "Plum", v: "--plum", hex: "#6D2158", use: "Brand plum. The one action per screen" },
];

const WATER = [
  { name: "Shallows", hex: "#92D8DC" },
  { name: "Bay", hex: "#3AA6B3" },
  { name: "Deep", hex: "#0B4A5D" },
];

const NIGHT = [
  { name: "Night paper", hex: "#140E13" },
  { name: "Night ink", hex: "#F1D6A2" },
  { name: "Amber action", hex: "#D99A4E" },
];

const ICONS: IconName[] = ["today", "coral", "stay", "camera", "bottle", "towel", "sun", "plate", "leaf", "check", "close", "external"];

const RULES = [
  "The reef is drawn live in the browser. Photographs only show real places, and are credited.",
  "One plum thing per screen: the action.",
  "Paper sheets sit over the reef. Radius 2px; circles only for round things.",
  "No shadows except the bottom sheet. Hairlines group things.",
  "Every word has a job. Buttons say the action. One short line per screen at most.",
  "Nothing grows unchecked: habits are proved with a photo, outings are confirmed by a Reef Host.",
  "The scene moves; the chrome doesn't. Interface motion is 0.2–0.45 s with no bounce. Reduced motion gets a still reef.",
  "Night is resort time in Grenada: moonlight on the reef, amber on near-black on the page, the light a nesting turtle can't see.",
];

const DONT = [
  "Inter, or a semibold-everything type scale",
  "Gradients or glows on buttons, cards or chrome",
  "Cards inside cards, coloured left borders, icon cards in rows of three",
  "Leaderboards, points, streaks, invented statistics",
  "Emoji, cartoon fish, stock reef photos",
  "Slogans, reassurances, 'unlock', 'elevate', 'seamless'",
];

const SHOTS: ShotName[] = ["reef", "nursery", "outplant", "above"];

export function Styleguide() {
  useTitle("Styleguide · Six Senses La Sagesse");
  const [pace, setPace] = useState<Pace>("some");
  const [night, setNight] = useState(false);
  const [shot, setShot] = useState<ShotName>("reef");
  const mode = useMemo(sceneMode, []);
  const corals = useMemo(() => Array.from({ length: 60 }, (_, i) => ({ tag: 400 + i, seed: 1000 + i * 37, growth: 0.15 + ((i * 0.618) % 1) * 0.85 })), []);
  const reefShot: ReefShot = { kind: "shot", name: shot };

  return (
    <div className={`sg${night ? " night" : ""}`}>
      <header className="sg-head">
        <Wordmark role="Styleguide" />
        <p className="sg-lede">
          Six Senses' own type: Canto for headings, from Adobe Fonts, and Avenir Next for text and labels, which every iPhone and Mac has. Plum is the
          one action.
        </p>
        <div className="sg-controls">
          <label className="toggle">
            <span className="toggle-text">Night</span>
            <input type="checkbox" checked={night} onChange={(e) => setNight(e.target.checked)} />
          </label>
          <Link to="/staff" className="link">
            Reef team
          </Link>
        </div>
      </header>

      <section className="sg-section">
        <h2 className="section-head">Rules</h2>
        <ol className="sg-rules">
          {RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </section>

      <section className="sg-section">
        <h2 className="section-head">The reef</h2>
        <div className="sg-reef">
          {mode === "poster" ? (
            <div className="g-poster" />
          ) : (
            <Suspense fallback={<div className="g-poster" />}>
              <ReefView corals={corals} mine={400} life={3} night={night ? 1 : 0} shot={reefShot} still={mode === "still"} />
            </Suspense>
          )}
        </div>
        <div className="sg-row">
          {SHOTS.map((s) => (
            <Button key={s} kind={shot === s ? "primary" : "secondary"} onClick={() => setShot(s)}>
              {s}
            </Button>
          ))}
        </div>
        <p className="fine">
          three.js, all procedural: staghorn grown from a seed, elkhorn, brain and star coral, sea fans, fish schools, a hawksbill and an eagle ray.
          One canvas serves the whole page and pauses when it's out of sight.
        </p>
      </section>

      <section className="sg-section">
        <h2 className="section-head">Colour</h2>
        <div className="sg-swatches">
          {SWATCHES.map((s) => (
            <div key={s.v} className="sg-swatch">
              <span style={{ background: `var(${s.v})` }} />
              <p>
                <strong>{s.name}</strong> <span className="num">{s.hex}</span>
              </p>
              <p className="fine">{s.use}</p>
            </div>
          ))}
        </div>
        <div className="sg-swatches sg-swatches-night">
          {[...WATER, ...NIGHT].map((s) => (
            <div key={s.name} className="sg-swatch">
              <span style={{ background: s.hex }} />
              <p>
                <strong>{s.name}</strong> <span className="num">{s.hex}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="sg-section">
        <h2 className="section-head">Type</h2>
        <div className="sg-type">
          <div>
            <p className="eyebrow">Display · Canto</p>
            <p className="sg-display">This one's yours.</p>
          </div>
          <div>
            <p className="eyebrow">Heading · Canto, 33px</p>
            <h3 className="g-title">Name your coral</h3>
          </div>
          <div>
            <p className="eyebrow">Body · Avenir Next, 17px</p>
            <p>Growing in the nursery at La Sagesse. Ready for the reef in about 3 months.</p>
          </div>
          <div>
            <p className="eyebrow">Label · Avenir Next Condensed</p>
            <p className="g-label">This week</p>
          </div>
        </div>
      </section>

      <section className="sg-section sg-two">
        <div>
          <h2 className="section-head">Buttons</h2>
          <div className="sg-row">
            <Button>
              <Icon name="camera" size={18} /> I did this
            </Button>
            <Button kind="secondary">I'm going</Button>
            <Button kind="quiet">Take another</Button>
            <Button disabled>Disabled</Button>
          </div>
          <p className="fine">One plum button per screen. Pressed: slightly smaller, darker plum. Focus: a 2px outline.</p>

          <h2 className="section-head sg-gap-top">Pace</h2>
          <div className="g-seg sg-gap" role="radiogroup" aria-label="Pace">
            {PACES.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={pace === p.id} className={pace === p.id ? "is-on" : ""} onClick={() => setPace(p.id)}>
                {p.title}
              </button>
            ))}
          </div>

          <h2 className="section-head sg-gap-top">Stages</h2>
          <ol className="g-stages sg-gap" aria-label="Stages">
            {STAGES.map((s, i) => (
              <li key={s.name} className={i < 2 ? "is-past" : i === 2 ? "is-now" : ""}>
                <span className="g-stage-dot" aria-hidden="true" />
                <span className="g-stage-name">{s.name}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="sg-paper">
          <h2 className="section-head">Today's rows</h2>
          <ul className="g-rows">
            <li className="g-row">
              <span className="g-tile" aria-hidden="true">
                <Icon name="bottle" size={24} />
              </span>
              <div className="g-row-text">
                <p className="g-row-title">Refill your bottle</p>
              </div>
              <div className="g-row-act">
                <Button>
                  <Icon name="camera" size={18} /> I did this
                </Button>
              </div>
            </li>
            <li className="g-row">
              <span className="g-tile" aria-hidden="true">
                <img src={PHOTOS.molinere.thumb} alt="" />
              </span>
              <div className="g-row-text">
                <p className="g-row-title">Snorkel the sculpture park</p>
                <p className="g-row-note">10 am · Molinere Bay, by boat</p>
              </div>
              <div className="g-row-act">
                <span className="g-row-state is-wait">Going</span>
              </div>
            </li>
            <li className="g-row">
              <span className="g-tile" aria-hidden="true">
                <Icon name="sun" size={24} />
              </span>
              <div className="g-row-text">
                <p className="g-row-title">Wear reef-safe sunscreen</p>
                <p className="g-row-note is-retake">Too blurry</p>
              </div>
              <div className="g-row-act">
                <Button kind="secondary">Retake</Button>
              </div>
            </li>
            <li className="g-row is-done">
              <span className="g-tile" aria-hidden="true">
                <Icon name="towel" size={24} />
              </span>
              <div className="g-row-text">
                <p className="g-row-title">Keep your towels</p>
              </div>
              <div className="g-row-act">
                <span className="g-row-state is-grown">
                  <Icon name="check" size={18} /> Grew
                </span>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section className="sg-section sg-two">
        <div>
          <h2 className="section-head">Icons</h2>
          <div className="sg-icons">
            {ICONS.map((n) => (
              <span key={n} title={n}>
                <Icon name={n} size={24} />
                <small>{n}</small>
              </span>
            ))}
          </div>
          <p className="fine">One set, 1.5px lines. Never in coloured circles.</p>
        </div>
        <div>
          <h2 className="section-head">Photography</h2>
          <Photo name="molinere" className="sg-photo" />
          <p className="fine">Real places in Grenada, graded warm, credited in the corner. Used on outings, the after-stay page and the program page.</p>
        </div>
      </section>

      <section className="sg-section">
        <h2 className="section-head">We don't use</h2>
        <ul className="sg-rules sg-dont">
          {DONT.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
