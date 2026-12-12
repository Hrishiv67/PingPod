/**
 * Building the bay takes the best part of a second of work. Done in one go it freezes the
 * page; done in slices the page keeps answering taps while the reef comes together.
 * `pause()` hands the main thread back whenever the current slice has run long enough.
 */
export type Pause = () => Promise<void>;

/** no slicing (tests, the lab) */
export const noPause: Pause = () => Promise.resolve();

export function slicer(budgetMs = 32): Pause {
  // a message channel, not setTimeout: it isn't clamped, even in a background tab
  const ch = typeof MessageChannel !== "undefined" ? new MessageChannel() : null;
  const waiting: (() => void)[] = [];
  if (ch) ch.port1.onmessage = () => waiting.shift()?.();
  let since = performance.now();
  return async () => {
    if (performance.now() - since < budgetMs) return;
    await new Promise<void>((done) => {
      if (!ch) return setTimeout(done, 0);
      waiting.push(done);
      ch.port2.postMessage(0);
    });
    since = performance.now();
  };
}
