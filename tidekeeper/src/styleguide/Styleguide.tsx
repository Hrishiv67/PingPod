import { lazy, Suspense, useMemo, useState } from "react";
import "../styles/styleguide.css";
import { ACTION_BY_ID, PACES, STAGES, type Pace } from "../lib/actions.ts";
import type { Log, Suggestion } from "../lib/store.ts";
import { useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Icon, Photo, Wordmark, type IconName } from "../components/ui.tsx";
import { Cards } from "../guest/Today.tsx";
import { CORAL_COLOURS, toneStyle } from "../guest/look.ts";
import { sceneMode } from "../reef3d/support.ts";
import type { ReefShot } from "../reef3d/ReefView.tsx";
import type { ShotName } from "../reef3d/camera.ts";

// The rules, written down, with the pieces in their states.

const ReefView = lazy(() => import("../reef3d/ReefView.tsx"));

const SWATCHES = [
  { name: "Deep water", v: "--paper", hex: "#071A33", use: "The page and the sheets over the reef" },
  { name: "Foam", v: "--ink", hex: "#F4F8FF", use: "Text" },
  { name: "Mist", v: "--ink-2", hex: "#A8BFDC", use: "Second lines only" },
];

/** Each thing to do wears one of these, everywhere it appears. */
const REEF_COLOURS = [
  { name: "Coral", v: "--coral", hex: "#FF5D8F", use: "The market, spawning, the big moments" },
  { name: "Lagoon", v: "--cyan", hex: "#3EE6E0", use: "Water: refills, the nursery dive" },
  { name: "Sun", v: "--gold", hex: "#FFCB4F", use: "Sunscreen, the beach clean" },
  { name: "Seagrass", v: "--lime", hex: "#A8F06C", use: "Earth Lab, mangroves, growth" },
  { name: "Sea fan", v: "--violet", hex: "#B49BFF", use: "Towels, the sculpture park" },
  { name: "Mango", v: "--mango", hex: "#FF9D4D", use: "Your plate, turtle watch" },
];

const NIGHT = [
  { name: "Night", hex: "#120C14" },
  { name: "Night ink", hex: "#F1D6A2" },
  { name: "Amber", hex: "#D99A4E" },
];

const ICONS: IconName[] = ["today", "coral", "stay", "camera", "qr", "bottle", "towel", "sun", "plate", "bag", "leaf", "sprout", "mask", "turtle", "fish", "ray", "sparkle", "check"];

const RULES = [
  "The reef is drawn live in the browser. Photographs only show real places in Grenada, and are credited.",
  "Each thing to do has one colour and one icon, everywhere it appears.",
  "Big, round and easy to hit: 20px cards, pill buttons, one tap does the thing.",
  "Proof fits the thing: a photo for sunscreen, a plate or a market buy; the code on a water station for a refill; a person for towels and outings.",
  "Every word has a job. Buttons say the action. One short line per card.",
  "When a coral grows, make it a moment: the camera flies to it, bubbles burst, its name pops.",
  "Night is resort time in Grenada: moonlight on the reef, amber on near-black, the light a nesting turtle can't see.",
  "Reduced motion gets a still reef and no bursts.",
];

const DONT = [
  "Inter, or a semibold-everything type scale",
  "A grey, washed-out reef",
  "A photo that proves nothing, like a refill or a towel",
  "Cards inside cards, leaderboards, invented statistics",
  "Emoji, cartoon fish, stock reef photos",
  "Slogans, reassurances, 'unlock', 'elevate', 'seamless'",
];

const at = Date.now();
const log = (actionId: string, status: Log["status"], extra: Partial<Log> = {}): Log => ({ id: `sg-${actionId}`, stayId: "sg", actionId, at, status, growth: 1, ...extra });
const SAMPLE: Suggestion[] = [
  { action: ACTION_BY_ID.refill },
  { action: ACTION_BY_ID.sunscreen, log: log("sunscreen", "retake", { reason: "Too blurry. Try again in the light" }) },
  { action: ACTION_BY_ID.sculptures, log: log("sculptures", "going"), note: "10 am · Molinere Bay, by boat" },
  { action: ACTION_BY_ID.towels, log: log("towels", "grown") },
];
const noop = () => {};

const SHOTS: ShotName[] = ["reef", "nursery", "outplant", "above"];

export function Styleguide() {
  useTitle("Styleguide · Six Senses La Sagesse");
  const [pace, setPace] = useState<Pace>("some");
  const [night, setNight] = useState(false);
  const [shot, setShot] = useState<ShotName>("reef");
  const mode = useMemo(sceneMode, []);
  const corals = useMemo(() => Array.from({ length: 60 }, (_, i) => ({ tag: 400 + i, seed: 1000 + i * 37, tint: i % CORAL_COLOURS.length, growth: 0.15 + ((i * 0.618) % 1) * 0.85 })), []);
  const reefShot: ReefShot = { kind: "shot", name: shot };

  return (
    <div className={`sg${night ? " night" : ""}`}>
      <header className="sg-head">
        <Wordmark role="Styleguide" />
        <p className="sg-lede">
          Six Senses' own type: Canto for headings, from Adobe Fonts, and Avenir Next for text and labels, which every iPhone and Mac has. Deep
          water underneath, reef colour on top.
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
          {REEF_COLOURS.map((s) => (
            <div key={s.v} className="sg-swatch">
              <span style={{ background: `var(${s.v})` }} />
              <p>
                <strong>{s.name}</strong> <span className="num">{s.hex}</span>
              </p>
              <p className="fine">{s.use}</p>
            </div>
          ))}
        </div>
        <h3 className="section-head sg-gap-top">Coral colours a guest can pick</h3>
        <div className="g-colours sg-gap" aria-hidden="true">
          {CORAL_COLOURS.map((c) => (
            <span key={c.name} className="g-colour" style={{ background: c.css }} title={c.name} />
          ))}
        </div>
        <div className="sg-swatches sg-swatches-night">
          {NIGHT.map((s) => (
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
            <p className="eyebrow">Heading · Canto</p>
            <h3 className="t-h">Today</h3>
          </div>
          <div>
            <p className="eyebrow">Body · Avenir Next</p>
            <p>Do good things here, and your coral grows. Then it goes on the reef.</p>
          </div>
          <div>
            <p className="eyebrow">Tag · Avenir Next, bold</p>
            <p>
              <span className="g-tag">No. 0417</span>
            </p>
          </div>
        </div>
      </section>

      <section className="sg-section sg-two">
        <div>
          <h2 className="section-head">Buttons</h2>
          <div className="sg-row">
            <Button kind="tone" style={toneStyle(ACTION_BY_ID.sunscreen)}>
              <Icon name="camera" size={18} /> Snap
            </Button>
            <Button kind="tone" style={toneStyle(ACTION_BY_ID.refill)}>
              <Icon name="qr" size={18} /> Scan
            </Button>
            <Button kind="tone" style={toneStyle(ACTION_BY_ID["earth-lab"])}>
              I'm in
            </Button>
            <Button kind="secondary">More things to do</Button>
            <Button kind="quiet">Not now</Button>
            <Button disabled>Disabled</Button>
          </div>
          <p className="fine">A button wears its card's colour. Pressed, it springs smaller. Focus: a 2px outline.</p>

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
          <h2 className="section-head">Today's cards</h2>
          <Cards list={SAMPLE} onPhoto={noop} onScan={noop} />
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
          <p className="fine">One set, 1.8px lines. On a card they sit on its colour.</p>
        </div>
        <div>
          <h2 className="section-head">Photography</h2>
          <Photo name="molinere" className="sg-photo" />
          <p className="fine">Real places in Grenada, credited in the corner. Only on things that happen at a real place: the outings, the market, turtle watch.</p>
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
