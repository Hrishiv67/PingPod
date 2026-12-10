import { setFeel, type Stay } from "../lib/store.ts";

/**
 * The one question the reef team asks twice, at check-in and at checkout: how much a
 * hotel stay can help a reef, 1 to 5. Optional; the dashboard shows how the answer moves.
 */
export function Feel({ stay, when }: { stay: Stay; when: "before" | "after" }) {
  const on = stay.feel?.[when];
  return (
    <fieldset className="g-feel">
      <legend className="g-pick-label">How much can one hotel stay help a reef?</legend>
      <div className="g-feel-row" role="radiogroup" aria-label="1 is not at all, 5 is a lot">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={on === n} className={`g-chip g-feel-chip${on === n ? " is-on" : ""}`} onClick={() => setFeel(when, n)}>
            {n}
          </button>
        ))}
      </div>
      <p className="g-feel-ends" aria-hidden="true">
        <span>Not at all</span>
        <span>A lot</span>
      </p>
    </fieldset>
  );
}
