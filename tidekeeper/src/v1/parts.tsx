import { useMemo } from "react";
import { ACTIONS, HELPS_LABEL, RESORT, SOURCES } from "../lib/data.ts";
import { counted, logAction, logSqft, undoLog, type Log, type State, type Suggestion } from "../lib/demo.ts";
import { formatSqft, sqftFromBushels, sqftInWords, SQFT_PER_BUSHEL } from "../lib/impact.ts";
import { tideLevel } from "../lib/tide.ts";
import { Button, Icon, Sheet } from "../components/ui.tsx";
import { ReefMap, type Mark } from "../components/ReefMap.tsx";

/** Marks for the reef chart: this guest plum, their party next, everyone else ink. */
export function useMarks(state: State, myId: string | null, podId?: string): Mark[] {
  return useMemo(() => {
    const pod = new Set(podId ? state.stays.filter((s) => s.podId === podId).map((s) => s.id) : []);
    // In the order they were counted, so a mark confirmed later lands on the edge
    // of the bed instead of shifting everyone else's.
    return counted(state)
      .slice()
      .sort((a, b) => (a.resolvedAt ?? a.at) - (b.resolvedAt ?? b.at))
      .map((l) => ({
        id: l.id,
        sqft: logSqft(l),
        tone: l.stayId === myId ? "mine" : pod.has(l.stayId) ? "pod" : "guest",
      }));
  }, [state, myId, podId]);
}

/** One thing to do. The first open row on a screen gets the plum button. */
export function ActionRow({
  s,
  primary,
  onCounted,
}: {
  s: Suggestion;
  primary: boolean;
  onCounted: (log: Log) => void;
}) {
  const { action, log, note } = s;
  const sqft = sqftFromBushels(action.bushels);
  const state = log?.status;
  return (
    <li className={`arow${state ? ` arow-${state}` : ""}`}>
      <div className="arow-text">
        <h3 className="arow-title">{action.title}</h3>
        <p className="arow-line">{action.line}</p>
        <p className="arow-meta">
          <span>{HELPS_LABEL[action.helps]}</span>
          <span aria-hidden="true"> · </span>
          <span className="num">
            {action.verify && action.id === "shell-bagging" ? "about " : ""}+{formatSqft(sqft)} sq ft
          </span>
          {note && (
            <>
              <span aria-hidden="true"> · </span>
              <span>{note}</span>
            </>
          )}
        </p>
      </div>
      <div className="arow-act">
        {!state && (
          <Button
            kind={primary ? "primary" : "secondary"}
            onClick={() => {
              const l = logAction(action.id);
              if (l) onCounted(l);
            }}
          >
            {action.verify ? "I'm going" : "I did this"}
          </Button>
        )}
        {state === "counted" && (
          <p className="arow-done">
            <Icon name="check" size={20} />
            <span>Counted</span>
          </p>
        )}
        {state === "waiting" && (
          <div className="arow-wait">
            <p>Your Tide Host confirms this at the session.</p>
            <button type="button" className="link" onClick={() => log && undoLog(log.id)}>
              I can't make it
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

/** "Your mark joins the reef": the one cinematic moment after an action. */
export function MarkMoment({
  log,
  state,
  myId,
  podId,
  now,
  onClose,
}: {
  log: Log | null;
  state: State;
  myId: string | null;
  podId?: string;
  now: number;
  onClose: () => void;
}) {
  const marks = useMarks(state, myId, podId);
  const action = log ? ACTIONS.find((a) => a.id === log.actionId) : undefined;
  const waiting = log?.status === "waiting";
  const sqft = log ? logSqft(log) : 0;
  const shell = state.stays.find((s) => s.id === myId)?.shell;
  const unit = formatSqft(sqft) === "1" ? "square foot" : "square feet";
  return (
    <Sheet open={Boolean(log)} onClose={onClose} label={waiting ? "See you there" : "Counted"}>
      {log && action && (
        <div className="moment">
          {!waiting ? (
            <>
              <div className="moment-map">
                <ReefMap
                  marks={marks}
                  baseMarks={state.season.baseMarks}
                  tide={tideLevel(now)}
                  newestId={log.id}
                  focusId={log.id}
                  focusLabel={shell ? `No. ${String(shell).padStart(4, "0")}` : undefined}
                  chrome={false}
                />
              </div>
              <p className="eyebrow">Counted</p>
              <h2 className="moment-title">
                <span className="num figure-type">+{formatSqft(sqft)}</span> {unit} of reef
              </h2>
              <p>
                Your mark is on the {RESORT.reefName}. That is {sqftInWords(sqft)} of new shell for young oysters to settle on.
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow">See you there</p>
              <h2 className="moment-title">{action.title}</h2>
              <p>
                {action.where ? `${action.where}. ` : ""}Your Tide Host confirms it at the session and your mark goes on the reef then.
              </p>
            </>
          )}
          <Button wide onClick={onClose}>
            Done
          </Button>
        </div>
      )}
    </Sheet>
  );
}

/** Every conversion and every source, in one place. No hidden maths. */
export function HowWeCount({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="How we count" tall>
      <div className="prose">
        <p>
          Everything is counted in one unit: <strong>square feet of oyster reef</strong>. Our restaurant's oyster shell is recycled into
          reef by South Carolina's SCORE program, where about 3 bushels of shell build 10 square feet.
        </p>
        <p>
          For each thing you do, the resort commits a set amount of that shell to the {RESORT.reefName}. Hands-on sessions count the shell
          you actually bag, confirmed by a Tide Host.
        </p>
      </div>
      <table className="rates">
        <caption className="eyebrow">Proposed pilot rates</caption>
        <thead>
          <tr>
            <th scope="col">Action</th>
            <th scope="col" className="r">
              Shell
            </th>
            <th scope="col" className="r">
              Reef
            </th>
          </tr>
        </thead>
        <tbody>
          {ACTIONS.map((a) => (
            <tr key={a.id}>
              <td>{a.title}</td>
              <td className="r num">{a.bushels} bu</td>
              <td className="r num">{formatSqft(a.bushels * SQFT_PER_BUSHEL)} sq ft</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="eyebrow sources-head">Sources</h3>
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
    </Sheet>
  );
}
