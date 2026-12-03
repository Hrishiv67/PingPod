import { useState } from "react";
import "../styles/staff.css";
import { ACTION_BY_ID, ACTIONS, DONE_LINE, HELPS_LABEL, LEVELS, SOURCES } from "../lib/data.ts";
import {
  counted,
  getMe,
  inHouse,
  participation,
  resetDemo,
  resolveLog,
  seasonSqft,
  setDemoSettings,
  simulateOne,
  sumSqft,
  weekLogs,
  type Log,
  type State,
  type Stay,
} from "../lib/demo.ts";
import { formatSqft, sqftFromBushels, sqftInWords } from "../lib/impact.ts";
import { ago, dayKey, formatDay, formatTime, nextLow, resortClock } from "../lib/tide.ts";
import { useNow, useStore } from "../lib/useStore.ts";
import { useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Disclosure, Icon, Wordmark } from "../components/ui.tsx";

// For Tide Hosts and managers. One job up front (confirm the hands-on sessions),
// then the numbers a general manager would ask for, then who it is good for.

type Tab = "queue" | "impact" | "people" | "demo";
const HOST_KEY = "tidekeeper-host-v1";
const shellNo = (n: number) => String(n).padStart(4, "0");
const pct = (x: number) => `${Math.round(x * 100)}%`;
const bu = (n: number) => `${Math.round(n * 10) / 10}`;

function readHost(state: State): string {
  try {
    const id = localStorage.getItem(HOST_KEY);
    if (id && state.hosts.some((h) => h.id === id)) return id;
  } catch {
    // ignore
  }
  return state.hosts[1]?.id ?? state.hosts[0].id;
}

export function Staff() {
  const { state } = useStore();
  const now = useNow(10_000);
  useTitle("Tide Host · Tidekeeper");
  const [tab, setTab] = useState<Tab>("queue");
  const [hostId, setHostId] = useState(() => readHost(state));
  const waiting = state.logs.filter((l) => l.status === "waiting").sort((a, b) => a.at - b.at);

  const tabs: { id: Tab; label: string }[] = [
    { id: "queue", label: waiting.length ? `To confirm (${waiting.length})` : "To confirm" },
    { id: "impact", label: "Impact" },
    { id: "people", label: "Who it helps" },
    { id: "demo", label: "Demo" },
  ];

  return (
    <div className="staff">
      <header className="staff-head">
        <div className="staff-brand">
          <Wordmark />
          <p className="staff-role">Tide Host</p>
        </div>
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
        {tab === "queue" && <Queue state={state} now={now} hostId={hostId} waiting={waiting} />}
        {tab === "impact" && <Impact state={state} now={now} />}
        {tab === "people" && <People state={state} now={now} />}
        {tab === "demo" && <Demo state={state} now={now} />}
      </main>

      <footer className="staff-foot">
        <Disclosure />
      </footer>
    </div>
  );
}

// ------------------------------------------------------------------ queue

function Queue({ state, now, hostId, waiting }: { state: State; now: number; hostId: string; waiting: Log[] }) {
  const [status, setStatus] = useState("");
  const byId = new Map(state.stays.map((s) => [s.id, s]));
  const today = state.logs
    .filter((l) => l.resolvedAt && dayKey(l.resolvedAt) === dayKey(now))
    .sort((a, b) => (b.resolvedAt ?? 0) - (a.resolvedAt ?? 0))
    .slice(0, 6);
  const hostName = (id?: string) => state.hosts.find((h) => h.id === id)?.name.split(" ")[0] ?? "A host";

  return (
    <>
      <section aria-labelledby="queue-h">
        <div className="staff-section-head">
          <h1 id="queue-h" className="staff-title">
            Waiting for you
          </h1>
          <p className="staff-lede">
            Guests who said they are coming to a session. Confirm when they are there; it puts their mark on the reef. Next low water{" "}
            <span className="num nowrap">{formatTime(nextLow(now))}</span>.
          </p>
        </div>
        <p className="staff-status" role="status">
          {status}
        </p>
        {waiting.length === 0 ? (
          <p className="empty">Nothing waiting. Guests appear here when they tap "I'm going" on a hands-on session.</p>
        ) : (
          <ul className="queue">
            {waiting.map((l, i) => {
              const stay = byId.get(l.stayId);
              return stay ? (
                <QueueRow key={l.id} log={l} stay={stay} now={now} primary={i === 0} hostId={hostId} onResolved={setStatus} />
              ) : null;
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="done-h" className="staff-block">
        <h2 id="done-h" className="section-head">
          Confirmed today
        </h2>
        {today.length === 0 ? (
          <p className="empty">None yet today.</p>
        ) : (
          <ul className="staff-list">
            {today.map((l) => {
              const s = byId.get(l.stayId);
              return (
                <li key={l.id}>
                  <span>
                    <strong>
                      {s?.first} {s?.last}
                    </strong>{" "}
                    {l.status === "counted" ? DONE_LINE[l.actionId] : `could not make ${ACTION_BY_ID[l.actionId]?.title.toLowerCase()}`}
                  </span>
                  <span className="staff-list-meta">
                    {l.status === "counted" ? `+${formatSqft(sqftFromBushels(l.bushels))} sq ft · ` : ""}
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

function QueueRow({
  log,
  stay,
  now,
  primary,
  hostId,
  onResolved,
}: {
  log: Log;
  stay: Stay;
  now: number;
  primary: boolean;
  hostId: string;
  onResolved: (msg: string) => void;
}) {
  const action = ACTION_BY_ID[log.actionId];
  const weighs = action?.id === "shell-bagging";
  const [bushels, setBushels] = useState(log.bushels);
  if (!action) return null;
  const sqft = sqftFromBushels(weighs ? bushels : log.bushels);

  return (
    <li className="qrow">
      <div className="qrow-who">
        <p className="qrow-name">
          {stay.first} {stay.last}
        </p>
        <p className="qrow-meta">
          Shell No. {shellNo(stay.shell)} · {stay.room} · said yes {ago(log.at, now)}
        </p>
      </div>
      <div className="qrow-what">
        <p className="qrow-action">{action.title}</p>
        <p className="qrow-meta">{action.where}</p>
      </div>
      {weighs ? (
        <div className="stepper" role="group" aria-label={`Bushels ${stay.first} bagged`}>
          <button type="button" aria-label="Half a bushel less" disabled={bushels <= 0.5} onClick={() => setBushels((b) => Math.max(0.5, b - 0.5))}>
            <Icon name="minus" size={20} />
          </button>
          <output aria-live="polite">
            <span>
              <span className="num">{bu(bushels)}</span> bu
            </span>
            <small className="num">{formatSqft(sqft)} sq ft</small>
          </output>
          <button type="button" aria-label="Half a bushel more" disabled={bushels >= 6} onClick={() => setBushels((b) => Math.min(6, b + 0.5))}>
            <Icon name="plus" size={20} />
          </button>
        </div>
      ) : (
        <p className="qrow-sqft num">+{formatSqft(sqft)} sq ft</p>
      )}
      <div className="qrow-act">
        <Button
          kind={primary ? "primary" : "secondary"}
          onClick={() => {
            resolveLog(log.id, true, hostId, weighs ? bushels : undefined);
            onResolved(`Confirmed for ${stay.first} ${stay.last}: +${formatSqft(sqft)} sq ft on the reef.`);
          }}
        >
          <Icon name="check" size={18} />
          Confirm
        </Button>
        <Button
          kind="quiet"
          onClick={() => {
            resolveLog(log.id, false, hostId);
            onResolved(`Marked "not today" for ${stay.first} ${stay.last}. Nothing was counted.`);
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
  const here = inHouse(state, now);
  const part = participation(state, now);
  const week = weekLogs(state, now);
  const weekSqft = sumSqft(week);
  const weekBushels = week.reduce((t, l) => t + l.bushels, 0);
  const season = seasonSqft(state);
  const byAction = ACTIONS.map((a) => {
    const ls = week.filter((l) => l.actionId === a.id);
    const b = ls.reduce((t, l) => t + l.bushels, 0);
    return { a, n: ls.length, b };
  }).sort((x, y) => y.b - x.b);
  const active = here.filter((s) => state.logs.some((l) => l.stayId === s.id && l.status !== "not-today")).length;

  return (
    <>
      <div className="staff-section-head">
        <h1 className="staff-title">Impact this week</h1>
        <p className="staff-lede">
          Everything is counted in square feet of oyster reef, built from the resort's own recycled shell through SCORE. Rates are proposed pilot
          rates.
        </p>
      </div>

      <dl className="kpis">
        <div>
          <dt>Guests taking part</dt>
          <dd className="num">{pct(part)}</dd>
          <p>
            {active} of {here.length} guests in house have done at least one thing.
          </p>
        </div>
        <div>
          <dt>Reef this week</dt>
          <dd className="num">
            {formatSqft(weekSqft)} <span>sq ft</span>
          </dd>
          <p>
            {bu(weekBushels)} bushels of shell, {sqftInWords(weekSqft)}.
          </p>
        </div>
        <div>
          <dt>Reef this season</dt>
          <dd className="num">
            {formatSqft(season)} <span>sq ft</span>
          </dd>
          <p>Toward {formatSqft(state.season.goalSqft)} sq ft at the spring SCORE build.</p>
        </div>
        <div>
          <dt>Things done this week</dt>
          <dd className="num">{week.length}</dd>
          <p>Hands-on sessions are counted only after a Tide Host confirms them.</p>
        </div>
      </dl>

      <section className="staff-block" aria-labelledby="by-h">
        <h2 id="by-h" className="section-head">
          By action, last 7 days
        </h2>
        <div className="table-scroll">
          <table className="rates staff-table">
            <thead>
              <tr>
                <th scope="col">Action</th>
                <th scope="col">Helps</th>
                <th scope="col" className="r">
                  Times
                </th>
                <th scope="col" className="r">
                  Shell
                </th>
                <th scope="col" className="r">
                  Reef
                </th>
              </tr>
            </thead>
            <tbody>
              {byAction.map(({ a, n, b }) => (
                <tr key={a.id}>
                  <td>{a.title}</td>
                  <td>{HELPS_LABEL[a.helps]}</td>
                  <td className="r num">{n}</td>
                  <td className="r num">{bu(b)} bu</td>
                  <td className="r num">{formatSqft(sqftFromBushels(b))} sq ft</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="staff-block" aria-labelledby="targets-h">
        <h2 id="targets-h" className="section-head">
          Pilot targets for the first season
        </h2>
        <div className="table-scroll">
          <table className="rates staff-table">
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col">Proposed target</th>
                <th scope="col" className="r">
                  Now
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Guests who do at least one thing</td>
                <td>1 in 3</td>
                <td className="r num">{pct(part)}</td>
              </tr>
              <tr>
                <td>Reef built from guest actions</td>
                <td>{formatSqft(state.season.goalSqft)} sq ft by the spring build</td>
                <td className="r num">{formatSqft(season)} sq ft</td>
              </tr>
              <tr>
                <td>Guests who open their reef page after they leave</td>
                <td>Tracked from launch</td>
                <td className="r num">{state.returns.reefVisits}</td>
              </tr>
              <tr>
                <td>Direct rebookings through the return walk</td>
                <td>Tracked from launch</td>
                <td className="r num">{state.returns.perksClaimed}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="fine staff-note">Targets are proposals for a first season, not results.</p>
      </section>

      <section className="staff-block" aria-labelledby="run-h">
        <h2 id="run-h" className="section-head">
          What it takes to run
        </h2>
        <ul className="staff-plain">
          <li>A web page, not an app. Guests scan the card in their room; nothing to download, no account.</li>
          <li>One screen in the lobby, and room cards printed in-house.</li>
          <li>Tide Hosts are the Earth Lab and recreation team. Confirming a session is one tap.</li>
          <li>The shell is the resort's own, from the oyster bar and roasts, recycled through SCORE.</li>
          <li>The reef is built at SCORE's spring low-tide builds, with guests and staff.</li>
        </ul>
      </section>

      <section className="staff-block" aria-labelledby="src-h">
        <h2 id="src-h" className="section-head">
          Sources
        </h2>
        <ul className="sources">
          {SOURCES.map((s) => (
            <li key={s.id}>
              <p>{s.fact}</p>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.source}
                <Icon name="external" size={14} />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

// ------------------------------------------------------------------ stakeholders

function People({ state, now }: { state: State; now: number }) {
  const here = inHouse(state, now);
  const week = weekLogs(state, now);
  const count = (id: string) => week.filter((l) => l.actionId === id).length;
  const bushelsWeek = week.reduce((t, l) => t + l.bushels, 0);
  const participants = new Set(week.map((l) => l.stayId));
  const perGuest = participants.size ? sumSqft(week) / participants.size : 0;
  const weekAgo = now - 7 * 86_400_000;
  const confirmations = (hostId: string) =>
    state.logs.filter((l) => l.hostId === hostId && l.status === "counted" && (l.resolvedAt ?? 0) > weekAgo).length;
  const tideCards = (state.returns.tideCards ?? 0) + state.stays.filter((s) => s.checkedOut).length;

  return (
    <>
      <div className="staff-section-head">
        <h1 className="staff-title">Who it helps</h1>
        <p className="staff-lede">The same week, seen from each side: guests, the team, the community around the resort, and Six Senses.</p>
      </div>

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
            {LEVELS.map((lv) => (
              <div key={lv.id}>
                <dt>Chose "{lv.title}"</dt>
                <dd className="num">{here.filter((s) => s.level === lv.id).length}</dd>
              </div>
            ))}
            <div>
              <dt>Reef per guest who took part</dt>
              <dd className="num">{formatSqft(perGuest)} sq ft</dd>
            </div>
          </dl>
          <p className="group-note">Every guest picks their own pace. Nobody is ranked; parties share a total.</p>
        </section>

        <section className="group" aria-labelledby="g-team">
          <h2 id="g-team" className="section-head">
            The team
          </h2>
          <dl className="facts">
            {state.hosts.map((h) => (
              <div key={h.id}>
                <dt>
                  {h.name}
                  <small>{h.post}</small>
                </dt>
                <dd className="num">{confirmations(h.id)}</dd>
              </div>
            ))}
          </dl>
          <p className="group-note">Sessions confirmed in the last 7 days. Hosts lead the work guests remember: the dock, the beach, the lab.</p>
        </section>

        <section className="group" aria-labelledby="g-community">
          <h2 id="g-community" className="section-head">
            The community
          </h2>
          <dl className="facts">
            <div>
              <dt>Visits to the Gullah Geechee market</dt>
              <dd className="num">{count("gullah-market")}</dd>
            </div>
            <div>
              <dt>Shell committed to SCORE</dt>
              <dd className="num">{bu(bushelsWeek)} bu</dd>
            </div>
            <div>
              <dt>Morning beach sweeps joined</dt>
              <dd className="num">{count("beach-sweep")}</dd>
            </div>
            <div>
              <dt>Earth Lab sessions</dt>
              <dd className="num">{count("earth-lab")}</dd>
            </div>
          </dl>
          <p className="group-note">The reef protects the marsh edge that local fishing and Daufuskie families depend on.</p>
        </section>

        <section className="group" aria-labelledby="g-brand">
          <h2 id="g-brand" className="section-head">
            Six Senses
          </h2>
          <dl className="facts">
            <div>
              <dt>Tide cards taken home</dt>
              <dd className="num">{tideCards}</dd>
            </div>
            <div>
              <dt>Reef page visits after a stay</dt>
              <dd className="num">{state.returns.reefVisits}</dd>
            </div>
            <div>
              <dt>Return walks saved (direct booking)</dt>
              <dd className="num">{state.returns.perksClaimed}</dd>
            </div>
          </dl>
          <p className="group-note">A reason to come back that belongs to this place, and a booking that comes direct.</p>
        </section>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ demo controls

function nextResortTime(now: number, hour: number, minute = 0): number {
  const top = Math.floor(now / 3_600_000) * 3_600_000;
  for (let i = 0; i < 50; i++) {
    const t = top + i * 3_600_000 + minute * 60_000;
    if (t > now && resortClock(t).hour === hour) return t;
  }
  return now;
}

function Demo({ state, now }: { state: State; now: number }) {
  const [confirming, setConfirming] = useState(false);
  const me = getMe();
  const myStay = me ? state.stays.find((s) => s.id === me) : undefined;
  const real = Date.now();
  const jump = (target: number) => setDemoSettings({ clockOffsetMs: target - real });
  const guestCount = counted(state).length;

  return (
    <>
      <div className="staff-section-head">
        <h1 className="staff-title">Demo controls</h1>
        <p className="staff-lede">For filming and presenting. Everything here changes the demo for every tab open in this browser.</p>
      </div>

      <section className="staff-block" aria-labelledby="clock-h">
        <h2 id="clock-h" className="section-head">
          Resort clock
        </h2>
        <p className="demo-clock">
          {formatDay(now)}, <span className="num">{formatTime(now)}</span>
          {state.settings.clockOffsetMs !== 0 && <span className="fine"> (moved from real time)</span>}
        </p>
        <div className="demo-buttons">
          <Button kind="secondary" onClick={() => setDemoSettings({ clockOffsetMs: 0 })} disabled={state.settings.clockOffsetMs === 0}>
            Real time
          </Button>
          <Button kind="secondary" onClick={() => jump(nextResortTime(real, 7, 15))}>
            Morning, 7:15 am
          </Button>
          <Button kind="secondary" onClick={() => jump(nextLow(real) - 20 * 60_000)}>
            Before low tide
          </Button>
          <Button kind="secondary" onClick={() => jump(nextResortTime(real, 20, 30))}>
            Evening, 8:30 pm
          </Button>
        </div>
      </section>

      <section className="staff-block" aria-labelledby="switch-h">
        <h2 id="switch-h" className="section-head">
          Switches
        </h2>
        <label className="toggle">
          <span className="toggle-text">
            Preview a turtle night
            <small>Lights Out mode on the guest app and lobby, as from May to October after 10 pm.</small>
          </span>
          <input type="checkbox" checked={state.settings.forceTurtleNight} onChange={(e) => setDemoSettings({ forceTurtleNight: e.target.checked })} />
        </label>
        <label className="toggle">
          <span className="toggle-text">
            Other guests on the lobby screen
            <small>While the lobby is open, another guest does something every 8 to 14 seconds.</small>
          </span>
          <input type="checkbox" checked={state.settings.simulate} onChange={(e) => setDemoSettings({ simulate: e.target.checked })} />
        </label>
        <div className="demo-buttons">
          <Button kind="secondary" onClick={() => simulateOne()}>
            Add one guest action now
          </Button>
        </div>
        <p className="fine">{guestCount} counted actions in the demo.</p>
      </section>

      <section className="staff-block" aria-labelledby="views-h">
        <h2 id="views-h" className="section-head">
          Views
        </h2>
        <ul className="staff-plain staff-links">
          <li>
            <Link to="/">Guest app</Link> on a phone
          </li>
          <li>
            <Link to="/lobby">Lobby screen</Link> on a TV or iPad, landscape
          </li>
          <li>
            <Link to="/card">Room card</Link> to print
          </li>
          {myStay && (
            <li>
              <Link to={`/reef/${myStay.shell}`}>Reef page for Shell No. {shellNo(myStay.shell)}</Link>, after the stay
            </li>
          )}
          <li>
            <Link to="/styleguide">Styleguide</Link>
          </li>
        </ul>
      </section>

      <section className="staff-block" aria-labelledby="reset-h">
        <h2 id="reset-h" className="section-head">
          Start over
        </h2>
        {confirming ? (
          <div className="demo-buttons">
            <Button
              kind="secondary"
              onClick={() => {
                resetDemo();
                try {
                  localStorage.removeItem("tidekeeper-intro-v1");
                } catch {
                  // ignore
                }
                setConfirming(false);
              }}
            >
              Yes, reset everything
            </Button>
            <Button kind="quiet" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <>
            <p className="fine">Clears the guest stay on this browser and reseeds a fresh week of activity.</p>
            <div className="demo-buttons">
              <Button kind="secondary" onClick={() => setConfirming(true)}>
                Reset the demo
              </Button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
