/**
 * What this take has set up already. Each step's setup (a fresh guest, the week one short
 * of the ray, the year playing out) runs once a take: stepping back and forward again
 * does nothing extra, and a reload of the studio doesn't redo it either, because the list
 * is kept in the tab's session. "Redo this step" runs one again on purpose; Start over,
 * or going back to the first step, starts a new take.
 */
export const DONE_KEY = "tk-studio-done";
/** the lionfish at the till, which happens once a take (by itself, or on its key) */
export const TILL = "till";

type Store = Pick<Storage, "getItem" | "setItem">;

const session = (): Store | null => {
  try {
    return typeof sessionStorage !== "undefined" ? sessionStorage : null;
  } catch {
    return null;
  }
};

export class TakeLog {
  private done: Set<string>;
  private store: Store | null;

  constructor(store: Store | null = session()) {
    this.store = store;
    let saved: unknown = null;
    try {
      saved = JSON.parse(store?.getItem(DONE_KEY) ?? "null");
    } catch {
      // a broken list: start the take's list again
    }
    this.done = new Set(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : []);
  }

  has(id: string) {
    return this.done.has(id);
  }

  /** mark it done; false if it was already */
  claim(id: string): boolean {
    if (this.done.has(id)) return false;
    this.done.add(id);
    this.save();
    return true;
  }

  /** forget these (a fresh guest: what came after needs setting up again) */
  forget(ids: Iterable<string>) {
    for (const id of ids) this.done.delete(id);
    this.save();
  }

  /** a new take */
  clear() {
    this.done.clear();
    this.save();
  }

  get list() {
    return [...this.done];
  }

  private save() {
    try {
      this.store?.setItem(DONE_KEY, JSON.stringify([...this.done]));
    } catch {
      // no storage: the list lasts as long as the page
    }
  }
}

/** Whether the guest on the phone has had their towels counted (the round reached the room). */
export const towelsCounted = (logs: { stayId: string; actionId: string; status: string }[], me: string | null) =>
  !!me && logs.some((l) => l.stayId === me && l.actionId === "towels" && l.status === "grown");
