import { useState, useEffect } from "react";
import { embed } from "../lib/mode.ts";
import "../styles/staff.css";
import { ACTION_BY_ID, HOST_CARDS, PACES, RETAKE_REASONS, STATIONS, UNLOCKS, YEAR_GOAL } from "../lib/actions.ts";
import { ago, dayKey, formatDay, formatTime, sessionLabel } from "../lib/clock.ts";
import { useNow, useResort } from "../lib/live.ts";
import { photoSrc } from "../lib/photos.ts";
import { PHOTOS, PROOF_CREDITS } from "../lib/places.ts";
import {
  approve,
  askRetake,
  getMe,
  impact,
  inHouse,
  jumpClock,
  nextSeaLife,
  notToday,
  PAST_GUEST,
  queue,
  resetDemo,
  seaLife,
  setPlanted,
  setSettings,
  setWeekTotal,
  simulateOne,
  WEEK_PRESETS,
  weekTotal,
  type Log,
  type State,
  type Stay,
} from "../lib/store.ts";
import { useQr, useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Disclosure, Icon, Photo, Wordmark } from "../components/ui.tsx";
import { tagLabel } from "../guest/stage.ts";

// For the reef team: an iPad at the dive shop, or a laptop in the GM's office.
// One job up front (check the photos, confirm the sessions), then the numbers.

type Tab = "queue" | "impact" | "people" | "program" | "demo";
const HOST_KEY = "tidekeeper-host-v2";
const INTRO_KEY = "tidekeeper-intro-v3";
const pct = (x: number) => `${Math.round(x * 100)}%`;
const DAY = 86_400_000;

function readHost(state: State): string {
  try {
    const id = localStorage.getItem(HOST_KEY);
    if (id && state.hosts.some((h) => h.id === id)) return id;
  } catch {
    // ignore
  }
  return state.hosts[0].id;
}

export function Staff() {
  const { state } = useResort();
  const now = useNow(10_000);
  useTitle("Reef team · Six Senses La Sagesse");
  const [tab, setTab] = useState<Tab>("queue");
  // the studio turns the laptop to the right tab for each beat
  useEffect(() => {
    if (embed) (window as unknown as { __tk?: { tab: (t: Tab) => void } }).__tk = { tab: setTab };
  }, []);
  const [hostId, setHostId] = useState(() => readHost(state));
  const { photos, sessions } = queue(state);
  const waiting = photos.length + sessions.length;

  const tabs: { id: Tab; label: string }[] = [
    { id: "queue", label: waiting ? `To check (${waiting})` : "To check" },
    { id: "impact", label: "Impact" },
    { id: "people", label: "Who it helps" },
    { id: "program", label: "Program" },
    { id: "demo", label: "Demo" },
  ];

  return (
    <div className="staff">
      <header className="staff-head">
        <Wordmark role="Reef team" />
        <label className="staff-host">
          <span className="eyebrow">Signed in as</span>
          <select
            value={hostId}
            onChange={(e) => {
              setHostId(e.target.value);
              try {
                localStorage.setItem(HOST_KEY, e.target.value);
              } catch {
                // ignore
              }
            }}
          >
            {state.hosts.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}, {h.post}
              </option>
            ))}
          </select>
        </label>
      </header>

      <nav className="staff-tabs" aria-label="Sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`staff-tab${tab === t.id ? " is-on" : ""}`}
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main className="staff-main" key={tab}>
        {tab === "queue" && <Queue state={state} now={now} hostId={hostId} photos={photos} sessions={sessions} />}
        {tab === "impact" && <Impact state={state} now={now} />}
        {tab === "people" && <People state={state} now={now} />}
        {tab === "program" && <Program />}
        {tab === "demo" && <Demo state={state} now={now} />}
      </main>

      <footer className="staff-foot">
        <Disclosure />
      </footer>
    </div>
  );
}

// ------------------------------------------------------------------ queue

function Queue({ state, now, hostId, photos, sessions }: { state: State; now: number; hostId: string; photos: Log[]; sessions: Log[] }) {
  const [status, setStatus] = useState("");
  const byId = new Map(state.stays.map((s) => [s.id, s]));
  const hostName = (id?: string) => state.hosts.find((h) => h.id === id)?.name.split(" ")[0] ?? "The reef team";
  const checked = state.logs
    .filter((l) => l.resolvedAt && dayKey(l.resolvedAt) === dayKey(now))
    .sort((a, b) => (b.resolvedAt ?? 0) - (a.resolvedAt ?? 0))
    .slice(0, 8);

  return (
    <>
      <h1 className="staff-title sr-only">To check</h1>
      <p className="staff-status" role="status">
        {status}
      </p>

      {photos.length === 0 && sessions.length === 0 && <p className="empty">Nothing to check.</p>}

      {photos.length > 0 && (
        <section aria-labelledby="photos-h">
          <h2 id="photos-h" className="section-head">
            Photos
          </h2>
          <ul className="pq">
            {photos.map((l, i) => {
              const stay = byId.get(l.stayId);
              return stay ? <PhotoCard key={l.id} log={l} stay={stay} now={now} primary={i === 0} hostId={hostId} onDone={setStatus} /> : null;
            })}
          </ul>
        </section>
      )}

      {sessions.length > 0 && (
        <section aria-labelledby="sessions-h" className="staff-block">
          <h2 id="sessions-h" className="section-head">
            Sessions
          </h2>
          <ul className="queue">
            {sessions.map((l, i) => {
              const stay = byId.get(l.stayId);
              return stay ? (
                <SessionRow key={l.id} log={l} stay={stay} now={now} primary={photos.length === 0 && i === 0} hostId={hostId} onDone={setStatus} />
              ) : null;
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="checked-h" className="staff-block">
        <h2 id="checked-h" className="section-head">
          Checked today
        </h2>
        {checked.length === 0 ? (
          <p className="empty">None yet today.</p>
        ) : (
          <ul className="staff-list">
            {checked.map((l) => {
              const s = byId.get(l.stayId);
              const a = ACTION_BY_ID[l.actionId];
              const what =
                l.status === "grown" ? a?.done : l.status === "retake" ? `retake: ${l.reason?.toLowerCase()}` : `not today: ${a?.title.toLowerCase()}`;
              return (
                <li key={l.id}>
                  <span>
                    <strong>
                      {s?.first} {s?.last}
                    </strong>{" "}
                    {what}
                  </span>
                  <span className="staff-list-meta">
                    {hostName(l.hostId)}, {ago(l.resolvedAt ?? l.at, now)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function Who({ stay, at, now, name = true }: { stay: Stay; at: number; now: number; name?: boolean }) {
  return (
    <p className="qrow-meta">
      {name && `${stay.first} ${stay.last} · `}
      {stay.coralName ?? "Coral not named"}, {tagLabel(stay.tag)} · {ago(at, now)}
    </p>
  );
}

/** A guest's proof photo, or a quiet blank if it isn't on this device. */
function ProofImage({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? <img src={src} alt={alt} onError={() => setFailed(true)} /> : <span>Photo not on this device</span>;
}

function PhotoCard({
  log,
  stay,
  now,
  primary,
  hostId,
  onDone,
}: {
  log: Log;
  stay: Stay;
  now: number;
  primary: boolean;
  hostId: string;
  onDone: (msg: string) => void;
}) {
  const [retake, setRetake] = useState(false);
  const action = ACTION_BY_ID[log.actionId];
  const src = photoSrc(log.photoId);
  if (!action) return null;
  return (
    <li className="pq-card">
      <div className="pq-photo">
        <ProofImage src={src} alt={`${stay.first}'s photo for ${action.title.toLowerCase()}`} />
      </div>
      <div className="pq-body">
        <p className="pq-what">{action.title}</p>
        <Who stay={stay} at={log.at} now={now} />
        <p className="pq-snap">{action.snap}</p>
        {log.hash && (
          <p className="pq-checked">
            <Icon name="check" size={14} /> Checked on the phone: bright, sharp, not sent before
          </p>
        )}
        {retake ? (
          <div className="pq-reasons" role="group" aria-label="Why it needs a retake">
            {RETAKE_REASONS.map((r) => (
              <Button
                key={r}
                kind="secondary"
                onClick={() => {
                  askRetake(log.id, hostId, r);
                  onDone(`Asked ${stay.first} for a retake: ${r.toLowerCase()}.`);
                }}
              >
                {r}
              </Button>
            ))}
            <Button kind="quiet" onClick={() => setRetake(false)}>
              Back
            </Button>
          </div>
        ) : (
          <div className="pq-act">
            <Button
              kind={primary ? "primary" : "secondary"}
              onClick={() => {
                approve(log.id, hostId);
                onDone(`${stay.coralName ?? `${stay.first}'s coral`} grew.`);
              }}
            >
              <Icon name="check" size={18} /> Approve
            </Button>
            <Button kind="quiet" onClick={() => setRetake(true)}>
              Retake
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

function SessionRow({
  log,
  stay,
  now,
  primary,
  hostId,
  onDone,
}: {
  log: Log;
  stay: Stay;
  now: number;
  primary: boolean;
  hostId: string;
  onDone: (msg: string) => void;
}) {
  const action = ACTION_BY_ID[log.actionId];
  if (!action) return null;
  return (
    <li className="qrow">
      <div className="qrow-what">
        <p className="qrow-action">{action.title}</p>
        <p className="qrow-meta">
          {action.session ? `${sessionLabel(action.session)} · ` : ""}
          {action.where ?? action.by}
        </p>
      </div>
      <div className="qrow-who">
        <p className="qrow-name">
          {stay.first} {stay.last}
        </p>
        <Who stay={stay} at={log.at} now={now} name={false} />
      </div>
      <div className="qrow-act">
        <Button
          kind={primary ? "primary" : "secondary"}
          onClick={() => {
            approve(log.id, hostId);
            onDone(`${stay.coralName ?? `${stay.first}'s coral`} grew.`);
          }}
        >
          <Icon name="check" size={18} /> Confirm
        </Button>
        <Button
          kind="quiet"
          onClick={() => {
            notToday(log.id, hostId);
            onDone(`Not today for ${stay.first} ${stay.last}.`);
          }}
        >
          Not today
        </Button>
      </div>
    </li>
  );
}

// ------------------------------------------------------------------ impact

function Impact({ state, now }: { state: State; now: number }) {
  const n = impact(state, now);
  const { reached, next } = seaLife(state, now);
  const here = inHouse(state, now);

  return (
    <>
      <h1 className="staff-title">Impact</h1>

      <dl className="kpis">
        <div>
          <dt>Corals growing</dt>
          <dd className="num">{n.growing}</dd>
          <p>One for each guest in house.</p>
        </div>
        <div>
          <dt>Ready for the reef</dt>
          <dd className="num">{n.ready}</dd>
          <p>Waiting to be planted.</p>
        </div>
        <div>
          <dt>Planted this season</dt>
          <dd className="num">{n.planted}</dd>
          <p>On the reef in the bay.</p>
        </div>
        <div>
          <dt>Guests taking part</dt>
          <dd className="num">{pct(n.participation)}</dd>
          <p>Of {here.length} in house.</p>
        </div>
      </dl>

      <dl className="kpis kpis-quiet">
        <div>
          <dt>Checked actions</dt>
          <dd className="num">{n.week}</dd>
          <p>This week.</p>
        </div>
        <div>
          <dt>Outings led</dt>
          <dd className="num">{n.sessions}</dd>
          <p>This week.</p>
        </div>
        <div>
          <dt>Bottles refilled</dt>
          <dd className="num">{n.refills.toLocaleString("en-US")}</dd>
          <p>This season.</p>
        </div>
        <div>
          <dt>Towel washes saved</dt>
          <dd className="num">{n.towels.toLocaleString("en-US")}</dd>
          <p>This season.</p>
        </div>
      </dl>

      <section className="staff-block" aria-labelledby="life-h">
        <h2 id="life-h" className="section-head">
          Sea life back this week
        </h2>
        <ol className="life-track">
          {UNLOCKS.map((u, i) => (
            <li key={u.step} className={i < reached ? "is-back" : i === reached ? "is-next" : ""}>
              <span className="life-dot" aria-hidden="true">
                {i < reached && <Icon name="check" size={14} />}
              </span>
              <span className="life-name">{u.name}</span>
              <span className="life-at num">{i === reached && next ? `${next.left} to go` : u.at}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="staff-block" aria-labelledby="run-h">
        <h2 id="run-h" className="section-head">
          What it takes
        </h2>
        <ul className="staff-plain">
          <li>A web page. Guests scan the card in their room.</li>
          <li>Habit photos are checked here in one tap. Outings are confirmed by the host who leads them.</li>
          <li>One staghorn fragment per guest, on coral trees in La Sagesse bay, kept by the marine team.</li>
          <li>One screen in the lobby.</li>
        </ul>
      </section>
    </>
  );
}

// ------------------------------------------------------------------ who it helps

function People({ state, now }: { state: State; now: number }) {
  const here = inHouse(state, now);
  const weekAgo = now - 7 * DAY;
  const week = state.logs.filter((l) => l.status === "grown" && (l.resolvedAt ?? l.at) > weekAgo);
  const count = (id: string) => week.filter((l) => l.actionId === id).length;
  const byHost = (hostId: string) => week.filter((l) => l.hostId === hostId).length;
  const n = impact(state, now);

  return (
    <>
      <h1 className="staff-title">Who it helps</h1>

      <div className="groups">
        <section className="group" aria-labelledby="g-guests">
          <h2 id="g-guests" className="section-head">
            Guests
          </h2>
          <dl className="facts">
            <div>
              <dt>In house now</dt>
              <dd className="num">{here.length}</dd>
            </div>
            {PACES.map((p) => (
              <div key={p.id}>
                <dt>Chose {p.title}</dt>
                <dd className="num">{here.filter((s) => s.pace === p.id).length}</dd>
              </div>
            ))}
          </dl>
          <p className="group-note">A coral of their own, and a reason to look forward to every day of the stay.</p>
        </section>

        <section className="group" aria-labelledby="g-team">
          <h2 id="g-team" className="section-head">
            Reef team
          </h2>
          <dl className="facts">
            {state.hosts.map((h) => (
              <div key={h.id}>
                <dt>
                  {h.name}
                  <small>{h.post}</small>
                </dt>
                <dd className="num">{byHost(h.id)}</dd>
              </div>
            ))}
          </dl>
          <p className="group-note">Checked this week. Hosts lead the outings guests remember.</p>
        </section>

        <section className="group" aria-labelledby="g-grenada">
          <h2 id="g-grenada" className="section-head">
            Grenada
          </h2>
          <dl className="facts">
            <div>
              <dt>Corals planted this season</dt>
              <dd className="num">{n.planted}</dd>
            </div>
            <div>
              <dt>Mangrove plantings</dt>
              <dd className="num">{count("mangroves")}</dd>
            </div>
            <div>
              <dt>Beach clean-ups joined</dt>
              <dd className="num">{count("beach-clean")}</dd>
            </div>
            <div>
              <dt>Purchases from Grenadian makers</dt>
              <dd className="num">{count("market")}</dd>
            </div>
          </dl>
          <p className="group-note">Healthier reefs for the island's fishers and dive shops, and spending that stays local.</p>
        </section>

        <section className="group" aria-labelledby="g-brand">
          <h2 id="g-brand" className="section-head">
            Six Senses
          </h2>
          <dl className="facts">
            <div>
              <dt>Coral pages opened after a stay</dt>
              <dd className="num">{state.returns.coralVisits}</dd>
            </div>
            <div>
              <dt>Return stays booked direct</dt>
              <dd className="num">{state.returns.returnStays}</dd>
            </div>
          </dl>
          <p className="group-note">Guests follow their coral home, and come back to dive and see it.</p>
        </section>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ program

const SOURCES = {
  iucn: "https://iucn.org/press-release/202411/over-40-coral-species-face-extinction-iucn-red-list",
  noaa: "https://www.fisheries.noaa.gov/species/staghorn-coral",
  iwlearn: "https://news.iwlearn.net/propagating-hope-for-caribbean-coral-reef-restoration",
  padi: "https://www.padi.com/au/en/blog/reef-restoration-grenada-orai",
  opening: "https://www.sixsenses.com/en/corporate/media-center/press-releases/2024/six-senses-la-sagesse-opening/",
  announcement: "https://www.sixsenses.com/en/corporate/media-center/press-releases/2017-2020/six-senses-la-sagesse-announcement/",
  laamu: "https://www.sixsenses.com/en/resorts/laamu/journal/caring-for-coral-babies",
  turtles: "https://puregrenada.com/ocean-spirits",
};

function Src({ href, children }: { href: string; children: string }) {
  return (
    <a className="src" href={href} target="_blank" rel="noreferrer">
      {children}
      <Icon name="external" size={13} />
    </a>
  );
}

function Program() {
  return (
    <>
      <div className="program-head">
        <div>
          <h1 className="staff-title">The program</h1>
          <p className="staff-lede">
            Every guest grows a real staghorn fragment on a coral tree in La Sagesse bay. Their habits and outings, checked by the reef team, grow
            it. When it's ready, the marine team plants it on the reef.
          </p>
        </div>
        <Photo name="nursery" className="program-photo" />
      </div>

      <div className="groups">
        <section aria-labelledby="why-coral-h">
          <h2 id="why-coral-h" className="section-head">
            Why staghorn
          </h2>
          <ul className="facts-list">
            <li>
              Staghorn and elkhorn coral are Critically Endangered in the Caribbean. <Src href={SOURCES.iucn}>IUCN, 2024</Src>
            </li>
            <li>
              Staghorn has lost about 97% of its population since the 1980s, mostly to white band disease. <Src href={SOURCES.noaa}>NOAA Fisheries</Src>
            </li>
            <li>
              Grenada's national nursery has grown 163 fragments at about 15 cm a year. <Src href={SOURCES.iwlearn}>IW:LEARN</Src>
            </li>
            <li>
              Dive shops on the island already keep coral restoration trees. <Src href={SOURCES.padi}>PADI</Src>
            </li>
          </ul>
        </section>

        <section aria-labelledby="why-here-h">
          <h2 id="why-here-h" className="section-head">
            Why La Sagesse
          </h2>
          <ul className="facts-list">
            <li>
              Six Senses' first Caribbean resort, opened in 2024, with an Earth Lab. <Src href={SOURCES.opening}>Six Senses</Src>
            </li>
            <li>
              Planned around mangrove enhancement and restoration. <Src href={SOURCES.announcement}>Six Senses</Src>
            </li>
            <li>
              Six Senses Laamu already raises coral with its guests. <Src href={SOURCES.laamu}>Six Senses Laamu</Src>
            </li>
            <li>
              Leatherbacks nest on Grenada's beaches from spring into July. <Src href={SOURCES.turtles}>Ocean Spirits</Src>
            </li>
          </ul>
        </section>
      </div>

      <section className="staff-block" aria-labelledby="honest-h">
        <h2 id="honest-h" className="section-head">
          How it stays honest
        </h2>
        <ul className="staff-plain">
          <li>A fragment needs months on the tree. The marine team plants a guest's coral when it's big enough, then sends them its photo.</li>
          <li>The fish on screen show the week's shared goal, not a fish count.</li>
          <li>
            Nobody just taps "done". Refills are scanned at the water station, outings with the host's card, towels by housekeeping. The rest is a photo
            the phone checks first (light, focus, not sent before) and a Reef Host approves in two taps.
          </li>
          <li>What it takes: four station stickers, six host cards, one lobby screen and a web app. No download, and it runs on the Earth Lab team that's already there.</li>
          <li>Pilot for a year and measure refills, towel reuse, how many guests join, and how many come back direct to see their coral.</li>
        </ul>
      </section>

      <section className="staff-block" aria-labelledby="partners-h">
        <h2 id="partners-h" className="section-head">
          Proposed partners
        </h2>
        <ul className="staff-plain">
          <li>Grenada Coral Reef Foundation and the Fisheries Division, for fragments, permits and planting sites</li>
          <li>Ocean Spirits, for the nesting season</li>
          <li>Makers at St George's market</li>
        </ul>
      </section>

      <section className="staff-block" aria-labelledby="credits-h">
        <h2 id="credits-h" className="section-head">
          Photographs
        </h2>
        <ul className="credits">
          {Object.values(PHOTOS).map((p) => (
            <li key={p.src}>
              <a href={p.page} target="_blank" rel="noreferrer">
                {p.place}
              </a>{" "}
              · {p.credit}, {p.license}
            </li>
          ))}
          {PROOF_CREDITS.map((p) => (
            <li key={p.page}>
              <a href={p.page} target="_blank" rel="noreferrer">
                {p.what}
              </a>{" "}
              (sample proof) · {p.credit}, {p.license}
            </li>
          ))}
        </ul>
        <p className="fine">The reef, the corals and the sea life in the app are drawn live in the browser.</p>
      </section>
    </>
  );
}

// ------------------------------------------------------------------ demo controls

/** A water station's sticker: its code, and the word under it for when a camera can't read it. */
function StationCode({ code, name, what = "the water station at" }: { code: string; name: string; what?: string }) {
  const url = `${window.location.origin}/s/${code}`;
  const qr = useQr(url, 360);
  return (
    <li className="station">
      {qr ? <img src={qr} alt={`QR code for ${what} ${name}`} /> : <span className="station-blank" />}
      <span className={`station-word${code.length > 7 ? " is-long" : ""}`}>{code}</span>
      <a href={url} className="station-name">
        {name.replace(/^the /, "")}
      </a>
    </li>
  );
}

function Demo({ state, now }: { state: State; now: number }) {
  const [confirming, setConfirming] = useState(false);
  const me = getMe();
  const myStay = me ? state.stays.find((s) => s.id === me) : undefined;
  const { next } = seaLife(state, now);
  const s = state.settings;

  return (
    <>
      <h1 className="staff-title">Demo</h1>

      <section className="staff-block staff-block-first" aria-labelledby="clock-h">
        <h2 id="clock-h" className="section-head">
          Resort clock
        </h2>
        <p className="demo-clock">
          {formatDay(now)}, <span className="num">{formatTime(now)}</span>
        </p>
        <div className="demo-buttons">
          <Button kind="secondary" onClick={() => jumpClock("now")} disabled={s.clockOffsetMs === 0}>
            Real time
          </Button>
          <Button kind="secondary" onClick={() => jumpClock("day")}>
            Morning
          </Button>
          <Button kind="secondary" onClick={() => jumpClock("sunset")}>
            Sunset
          </Button>
          <Button kind="secondary" onClick={() => jumpClock("night")}>
            Night
          </Button>
        </div>
      </section>

      <section className="staff-block" aria-labelledby="switch-h">
        <h2 id="switch-h" className="section-head">
          Switches
        </h2>
        <label className="toggle">
          <span className="toggle-text">
            Approve my own photos
            <small>A guest's photo is approved after 5 seconds, so one person can film the coral growing.</small>
          </span>
          <input type="checkbox" checked={s.autoApprove} onChange={(e) => setSettings({ autoApprove: e.target.checked })} />
        </label>
        <label className="toggle">
          <span className="toggle-text">
            Other guests
            <small>While the lobby is open, another guest does something every few seconds.</small>
          </span>
          <input type="checkbox" checked={s.simulate} onChange={(e) => setSettings({ simulate: e.target.checked })} />
        </label>
        <label className="toggle">
          <span className="toggle-text">
            Nesting season
            <small>Shows "Turtle watch with Ocean Spirits" whatever the month.</small>
          </span>
          <input type="checkbox" checked={s.nesting} onChange={(e) => setSettings({ nesting: e.target.checked })} />
        </label>
        <div className="demo-buttons">
          <Button kind="secondary" onClick={() => nextSeaLife()} disabled={!next}>
            {next ? `Bring back the ${next.name.toLowerCase()}` : "All sea life is back"}
          </Button>
          <Button kind="secondary" onClick={() => simulateOne()}>
            Add a guest action
          </Button>
        </div>
      </section>

      <section className="staff-block" aria-labelledby="reef-h">
        <h2 id="reef-h" className="section-head">
          The reef
        </h2>
        <label className="demo-range">
          <span className="toggle-text">
            Corals planted this year: <span className="num">{state.season.planted}</span> of {YEAR_GOAL}
            <small>Fills the restoration site. Press Y on the lobby to play the year from January.</small>
          </span>
          <input type="range" min={0} max={YEAR_GOAL} step={1} value={state.season.planted} onChange={(e) => setPlanted(+e.target.value)} />
        </label>
        <p className="fine">
          This week: <span className="num">{weekTotal(state, now)}</span> good things
        </p>
        <div className="demo-buttons">
          {WEEK_PRESETS.map((p) => (
            <Button key={p.id} kind="secondary" onClick={() => setWeekTotal(p.total)}>
              {p.label}
            </Button>
          ))}
        </div>
      </section>

      <section className="staff-block" aria-labelledby="stations-h">
        <h2 id="stations-h" className="section-head">
          Water stations
        </h2>
        <p className="fine">Print these for the stations. A guest scans one with the phone camera after a refill.</p>
        <ul className="stations">
          {STATIONS.map((s) => (
            <StationCode key={s.code} code={s.code} name={s.name} />
          ))}
        </ul>
      </section>

      <section className="staff-block" aria-labelledby="cards-h">
        <h2 id="cards-h" className="section-head">
          Host cards
        </h2>
        <p className="fine">
          Each host carries the card for their outing. Guests scan it there, so the coral grows on the spot and the host gets the credit. A real
          build would change the word each day, so a photo of the card won't work tomorrow.
        </p>
        <ul className="stations">
          {HOST_CARDS.map((c) => (
            <StationCode
              key={c.code}
              code={c.code}
              name={`${state.hosts.find((h) => h.id === c.hostId)?.name.split(" ")[0] ?? "Host"} · ${ACTION_BY_ID[c.action].title}`}
              what="the host card for"
            />
          ))}
        </ul>
      </section>

      <section className="staff-block" aria-labelledby="views-h">
        <h2 id="views-h" className="section-head">
          Screens
        </h2>
        <ul className="staff-plain staff-links">
          <li>
            <Link to="/">Guest app</Link>, on a phone
          </li>
          <li>
            <Link to="/lobby">Lobby</Link>, on a TV, landscape
          </li>
          <li>
            <Link to="/card">Room card</Link>, to print
          </li>
          {myStay?.coralName && (
            <li>
              <Link to={`/coral/${myStay.tag}`}>{myStay.coralName}, after the stay</Link>, and{" "}
              <Link to={`/coral/${myStay.tag}?later=6`}>six months on</Link>
            </li>
          )}
          <li>
            <Link to={`/coral/${PAST_GUEST.tag}`}>{PAST_GUEST.coral}</Link>, a coral already on the reef
          </li>
          <li>
            <Link to="/styleguide">Styleguide</Link>
          </li>
        </ul>
      </section>

      <section className="staff-block" aria-labelledby="reset-h">
        <h2 id="reset-h" className="section-head">
          Start over
        </h2>
        <p className="fine">Clears the guest stay on this browser and starts a fresh week.</p>
        <div className="demo-buttons">
          {confirming ? (
            <>
              <Button
                kind="secondary"
                onClick={() => {
                  resetDemo();
                  try {
                    localStorage.removeItem(INTRO_KEY);
                  } catch {
                    // ignore
                  }
                  setConfirming(false);
                }}
              >
                Yes, reset
              </Button>
              <Button kind="quiet" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </>
          ) : (
            <Button kind="secondary" onClick={() => setConfirming(true)}>
              Reset the demo
            </Button>
          )}
        </div>
      </section>
    </>
  );
}
