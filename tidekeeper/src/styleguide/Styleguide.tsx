import { useMemo, useState } from "react";
import "../styles/styleguide.css";
import { LEVELS, type Level } from "../lib/data.ts";
import { useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Icon, Photo, Wordmark, type IconName } from "../components/ui.tsx";
import { ReefMap, type Mark } from "../components/ReefMap.tsx";
import { Meter } from "../guest/ReefTab.tsx";

// The rules, written down, with every component in every state.

const SWATCHES = [
  { name: "Paper", v: "--paper", hex: "#F7F4EF", use: "Page" },
  { name: "Paper 2", v: "--paper-2", hex: "#EFE9E0", use: "Water on the chart, quiet panels" },
  { name: "Paper 3", v: "--paper-3", hex: "#E4DCCF", use: "Marsh on the chart" },
  { name: "Ink", v: "--ink", hex: "#1F1D1B", use: "Text, marks, selected states" },
  { name: "Grey", v: "--ink-2", hex: "#5D5E5E", use: "Brand grey. Secondary copy only" },
  { name: "Plum", v: "--plum", hex: "#6D2158", use: "Brand plum. The one action per screen, and your mark" },
];

const NIGHT = [
  { name: "Night paper", hex: "#140E13" },
  { name: "Night ink", hex: "#F1D6A2" },
  { name: "Amber action", hex: "#D99A4E" },
];

const ICONS: IconName[] = ["today", "reef", "stay", "check", "close", "back", "chevron", "share", "info", "tide-up", "tide-down", "external", "print"];

const RULES = [
  "One plum thing per screen: the action. Plum is never decoration.",
  "Real Lowcountry photographs, credited. No illustration, no emoji.",
  "Radius 2px. Circles only for things that are round: reef marks, radios, the toggle.",
  "No shadows except the bottom sheet. Hairline rules group things, not boxes.",
  "Body copy is full ink at 17px or more. Grey is for secondary lines only.",
  "Every number is in one unit, square feet of reef, with a picture in words and a source.",
  "Interface motion is 0.2–0.45s, eased out, no bounce, nothing loops. Three cinematic moments only: the arrival, a mark joining the reef, the lobby.",
  "Every animation has a reduced-motion version. Every list has an empty state. Every control has a disabled state.",
  "Turtle nights are their own design: amber on near-black, the light a nesting turtle cannot see.",
];

const DONT = [
  "Inter, Geist or a semibold-everything type scale",
  "Gradients, glows, aurora backgrounds, neon, the default emerald green",
  "Three icon cards in a row; cards inside cards; colored left borders",
  "Status dots that mean nothing; animated loaders and spinners",
  "Dashed 'blueprint' graphics, fake telemetry, cartoon illustration",
  "'Unlock', 'Elevate', 'Seamless'; invented round statistics; placeholder names",
  "Leaderboards. Parties share a total; nobody is ranked",
];

function sampleMarks(n: number): Mark[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `s${i}`,
    sqft: [0.3, 0.7, 1, 1.7, 3.3][i % 5],
    tone: i === n - 1 ? "mine" : i % 9 === 0 ? "pod" : "guest",
  }));
}

export function Styleguide() {
  useTitle("Styleguide · Tidekeeper");
  const [level, setLevel] = useState<Level>("some");
  const [tide, setTide] = useState(0.35);
  const [night, setNight] = useState(false);
  const marks = useMemo(() => sampleMarks(140), []);

  return (
    <div className={`sg${night ? " night" : ""}`}>
      <header className="sg-head">
        <Wordmark />
        <div>
          <p className="eyebrow">Tidekeeper</p>
          <h1 className="sg-title">Styleguide</h1>
          <p className="sg-lede">
            Six Senses, measured: the brand's plum and grey, Canto and Avenir Next set with open stand-ins (Marcellus, Nunito Sans, Barlow
            Condensed) behind three variables, so a licensed kit is a three-line swap.
          </p>
        </div>
        <div className="sg-controls">
          <label className="toggle">
            <span className="toggle-text">Turtle night</span>
            <input type="checkbox" checked={night} onChange={(e) => setNight(e.target.checked)} />
          </label>
          <Link to="/staff" className="link">
            Staff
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
            <p className="eyebrow">Display · Marcellus for Canto</p>
            <p className="sg-display">Leave the coast a little stronger.</p>
          </div>
          <div>
            <p className="eyebrow">Heading · 33px</p>
            <h3 className="screen-title">Good morning, Avery.</h3>
          </div>
          <div>
            <p className="eyebrow">Lead · 21px</p>
            <p className="lead">Everything you choose to do here adds to a real oyster reef.</p>
          </div>
          <div>
            <p className="eyebrow">Body · Nunito Sans for Avenir Next, 17px</p>
            <p>Hang the card on your door and housekeeping skips the wash today.</p>
          </div>
          <div>
            <p className="eyebrow">Label · Barlow Condensed for Avenir Next Condensed</p>
            <p className="section-head sg-label">Wildlife habitat · +3.3 sq ft</p>
          </div>
        </div>
      </section>

      <section className="sg-section">
        <h2 className="section-head">Buttons</h2>
        <div className="sg-row">
          <Button>I did this</Button>
          <Button kind="secondary">I'm going</Button>
          <Button kind="quiet">
            How we count <Icon name="info" size={18} />
          </Button>
          <Button disabled>Disabled</Button>
          <Button kind="secondary" disabled>
            Disabled
          </Button>
        </div>
        <p className="fine">Primary is plum, and there is one per screen. Pressed: 1.5% smaller, darker plum. Focus: a 2px plum outline.</p>
      </section>

      <section className="sg-section">
        <h2 className="section-head">Action rows</h2>
        <ul className="arows">
          <li className="arow">
            <div className="arow-text">
              <h3 className="arow-title">Keep your towels and sheets</h3>
              <p className="arow-line">Hang the card on your door and housekeeping skips the wash today.</p>
              <p className="arow-meta">Water and energy · +1 sq ft</p>
            </div>
            <div className="arow-act">
              <Button>I did this</Button>
            </div>
          </li>
          <li className="arow">
            <div className="arow-text">
              <h3 className="arow-title">Make something at Earth Lab</h3>
              <p className="arow-line">Forty-five minutes: soap from kitchen oil, compost, or lip balm.</p>
              <p className="arow-meta">Food waste · +1.7 sq ft · Earth Lab, daily at 11 am</p>
            </div>
            <div className="arow-act">
              <Button kind="secondary">I'm going</Button>
            </div>
          </li>
          <li className="arow arow-waiting">
            <div className="arow-text">
              <h3 className="arow-title">Bag shell for the reef</h3>
              <p className="arow-line">Fill mesh bags with the resort's oyster shell.</p>
              <p className="arow-meta">Wildlife habitat · about +3.3 sq ft</p>
            </div>
            <div className="arow-act">
              <div className="arow-wait">
                <p>Your Tide Host confirms this at the session.</p>
                <button type="button" className="link">
                  I can't make it
                </button>
              </div>
            </div>
          </li>
          <li className="arow arow-counted">
            <div className="arow-text">
              <h3 className="arow-title">Refill your glass bottle</h3>
              <p className="arow-line">There is a filtered water station on every floor and at the pool.</p>
              <p className="arow-meta">Plastic · +0.3 sq ft</p>
            </div>
            <div className="arow-act">
              <p className="arow-done">
                <Icon name="check" size={20} />
                <span>Counted</span>
              </p>
            </div>
          </li>
        </ul>
      </section>

      <section className="sg-section sg-two">
        <div>
          <h2 className="section-head">Choices</h2>
          <fieldset className="choices">
            <legend className="sr-only">Pace</legend>
            {LEVELS.map((l) => (
              <label key={l.id} className={`choice${level === l.id ? " is-on" : ""}`}>
                <input type="radio" name="sg-level" checked={level === l.id} onChange={() => setLevel(l.id)} />
                <span className="choice-dot" aria-hidden="true" />
                <span className="choice-text">
                  <span className="choice-title">{l.title}</span>
                  <span className="choice-line">{l.line}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </div>
        <div>
          <h2 className="section-head">Segmented</h2>
          <div className="segmented sg-gap" role="radiogroup" aria-label="Pace">
            {LEVELS.map((l) => (
              <button key={l.id} type="button" role="radio" aria-checked={level === l.id} className={`seg${level === l.id ? " is-on" : ""}`} onClick={() => setLevel(l.id)}>
                {l.title}
              </button>
            ))}
          </div>
          <h2 className="section-head sg-gap-top">Meter</h2>
          <div className="sg-gap">
            <Meter value={212} goal={320} label="Example" />
          </div>
          <h2 className="section-head sg-gap-top">Empty state</h2>
          <p className="empty">Nothing yet. Your first mark goes on the reef from the Today tab.</p>
        </div>
      </section>

      <section className="sg-section">
        <h2 className="section-head">The reef chart</h2>
        <figure className="sg-chart">
          <ReefMap marks={marks} baseMarks={420} tide={tide} newestId={marks[marks.length - 1].id} />
        </figure>
        <label className="sg-range">
          <span className="eyebrow">Tide {Math.round(tide * 100)}%</span>
          <input type="range" min={0} max={1} step={0.01} value={tide} onChange={(e) => setTide(Number(e.target.value))} />
        </label>
        <p className="fine">
          Drawn like a survey chart: solid hairlines, a scale bar, the real coordinates. One mark for every thing a guest did, laid from the middle of
          the bed outward. Water covers the bed as the tide comes in.
        </p>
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
          <p className="fine">Drawn as one set at 1.5px. Never in coloured circles.</p>
        </div>
        <div>
          <h2 className="section-head">Photography</h2>
          <Photo name="reef" className="sg-photo" />
          <p className="fine">Real places on this coast, slightly warmed. Credited in the corner.</p>
        </div>
      </section>

      <section className="sg-section">
        <h2 className="section-head">We do not</h2>
        <ul className="sg-rules sg-dont">
          {DONT.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
