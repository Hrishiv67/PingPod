import type { CSSProperties } from "react";
import { stageOf, UNLOCKS } from "../lib/actions.ts";
import { useNow, useResort } from "../lib/live.ts";
import { oneEach, pointsOf, reefNow, weekTotal } from "../lib/store.ts";
import { GUIDE, type GuideEntry } from "../reef3d/guide.ts";
import { MARLEY_SPOT } from "../reef3d/siteMath.ts";
import type { PickInfo } from "../reef3d/shot.ts";
import { Icon } from "./ui.tsx";

const TONE: Record<string, string> = { fish: "var(--cyan)", turtle: "var(--gold)", ray: "var(--violet)", coral: "var(--coral)", leaf: "var(--lime)", sprout: "var(--lime)", sparkle: "var(--gold)", reef: "var(--mango)" };

/** The line under the guide's own: whose coral it is, or what brought it back. */
function useNote(pick: PickInfo, me?: string | null): string | undefined {
  const { state } = useResort();
  const now = useNow();
  const g = GUIDE[pick.id];
  if (pick.tag !== undefined) {
    const stay = state.stays.find((s) => s.tag === pick.tag);
    if (!stay?.coralName) return undefined;
    // corals are named, never guests: this screen can be a public one
    const mine = state.stays.find((s) => s.id === me);
    const whose = mine && mine.partyId === stay.partyId ? "Your room's" : "Another room's";
    return `${stay.coralName} · ${whose} · ${stageOf(pointsOf(state, stay.id)).name}`;
  }
  if (pick.id === "site") {
    const { planted } = reefNow(state, now);
    if (pick.spot === MARLEY_SPOT) return "No. 0212, grown by a guest who stayed in August";
    return `${planted} corals planted here this year`;
  }
  if (pick.id === "tree") {
    const n = oneEach(state.stays.filter((s) => !s.checkedOut && s.coralName)).length;
    return `${n} rooms' corals hanging now`;
  }
  if (g.unlock !== undefined) return `Back this week: ${UNLOCKS[g.unlock].at} good things from guests brought it (${weekTotal(state, now)} so far)`;
  return undefined;
}

/** What you tapped on the reef, from the field guide. */
export function FieldCard({ pick, me, onClose, className, style }: { pick: PickInfo; me?: string | null; onClose: () => void; className?: string; style?: CSSProperties }) {
  const g: GuideEntry = GUIDE[pick.id];
  const note = useNote(pick, me);
  return (
    <aside className={`field-card${className ? ` ${className}` : ""}`} style={{ "--tone": TONE[g.icon] ?? "var(--cyan)", ...style } as CSSProperties} aria-live="polite">
      <span className="field-icon" aria-hidden="true">
        <Icon name={g.icon} size={26} />
      </span>
      <div className="field-text">
        <p className="field-name">{g.name}</p>
        {(g.latin || g.status) && (
          <p className="field-sub">
            {g.latin && <i>{g.latin}</i>}
            {g.status && <span className="field-status">{g.status}</span>}
          </p>
        )}
        <p className="field-line">{g.line}</p>
        {note && <p className="field-note">{note}</p>}
      </div>
      <button type="button" className="field-x" onClick={onClose} aria-label="Close">
        <Icon name="close" size={18} />
      </button>
    </aside>
  );
}

/** A small label that follows the mouse over the reef. */
export function HoverLabel({ pick, at }: { pick: PickInfo; at: { x: number; y: number } }) {
  return (
    <span className="field-hover" style={{ left: at.x, top: at.y }} aria-hidden="true">
      {GUIDE[pick.id].name}
    </span>
  );
}
