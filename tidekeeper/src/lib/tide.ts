// The resort's clock: Eastern time, a semi-diurnal tide and turtle nights.
// A live build would read NOAA tide predictions for Calibogue Sound; the prototype
// uses the principal lunar tide (12 h 25 min) from a fixed high water so the
// pattern is realistic and repeatable on camera.

export const TZ = "America/New_York";
export const TIDE_PERIOD_MS = 12.42 * 3_600_000;
/** A reference high water: 3 Dec 2026, 9:12 am Eastern. */
export const HIGH_WATER_REF = Date.UTC(2026, 11, 3, 14, 12);

/** 0 at low water, 1 at high water. */
export function tideLevel(t: number): number {
  const phase = (2 * Math.PI * (t - HIGH_WATER_REF)) / TIDE_PERIOD_MS;
  return (1 + Math.cos(phase)) / 2;
}

/** Rising or falling. */
export function tideRising(t: number): boolean {
  const phase = (((t - HIGH_WATER_REF) % TIDE_PERIOD_MS) + TIDE_PERIOD_MS) % TIDE_PERIOD_MS;
  return phase > TIDE_PERIOD_MS / 2;
}

function nextAtPhase(t: number, offset: number): number {
  const since = (((t - HIGH_WATER_REF - offset) % TIDE_PERIOD_MS) + TIDE_PERIOD_MS) % TIDE_PERIOD_MS;
  return since === 0 ? t : t + (TIDE_PERIOD_MS - since);
}

export const nextHigh = (t: number) => nextAtPhase(t, 0);
export const nextLow = (t: number) => nextAtPhase(t, TIDE_PERIOD_MS / 2);

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "numeric",
  hourCycle: "h23",
  month: "numeric",
});

/** Hour (0–23) and month (1–12) at the resort. */
export function resortClock(t: number): { hour: number; month: number } {
  const parts = partsFmt.formatToParts(new Date(t));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { hour: get("hour") % 24, month: get("month") };
}

/** Nesting season is May–October. */
export function isTurtleSeason(t: number): boolean {
  const { month } = resortClock(t);
  return month >= 5 && month <= 10;
}

/** Lights Out hours: 10 pm to 6 am during nesting season. */
export function isTurtleNight(t: number): boolean {
  const { hour } = resortClock(t);
  return isTurtleSeason(t) && (hour >= 22 || hour < 6);
}

export function partOfDay(t: number): "morning" | "afternoon" | "evening" {
  const { hour } = resortClock(t);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  return "evening";
}

const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long" });
const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "long", day: "numeric" });
const shortDateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric" });

/** "4:10 PM" → "4:10 pm" */
export const formatTime = (t: number) => timeFmt.format(new Date(t)).replace("AM", "am").replace("PM", "pm");
export const formatDay = (t: number) => dayFmt.format(new Date(t));
export const formatDate = (t: number) => dateFmt.format(new Date(t));
export const formatShortDate = (t: number) => shortDateFmt.format(new Date(t));

const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
/** "2026-12-03" at the resort. */
export const dayKey = (t: number) => dayKeyFmt.format(new Date(t));

/** "today at 4:10 pm" / "tomorrow at 4:35 am" */
export function whenLabel(t: number, now: number): string {
  const same = dayKey(t) === dayKey(now);
  const tomorrow = dayKey(t) === dayKey(now + 86_400_000);
  const day = same ? "today" : tomorrow ? "tomorrow" : formatDay(t);
  return `${day} at ${formatTime(t)}`;
}

/** "just now", "12 min ago", "3 h ago", "Tuesday" */
export function ago(t: number, now: number): string {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 20) return `${h} h ago`;
  return formatDay(t);
}
