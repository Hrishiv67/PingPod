// The resort's clock: Grenada time (Atlantic Standard, no daylight saving), day and
// night as the reef shows them, and the leatherback nesting season.

export const TZ = "America/Grenada";
const DAY = 86_400_000;

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
  month: "numeric",
});

/** Hour as a decimal (0 to 24) and month (1 to 12) at the resort. */
export function resortClock(t: number): { hour: number; month: number } {
  const parts = partsFmt.formatToParts(new Date(t));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { hour: (get("hour") % 24) + get("minute") / 60, month: get("month") };
}

const ramp = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

/** 0 in daylight, 1 at night, easing through sunset (about 6 pm) and sunrise (about 6 am). */
export function nightAmount(t: number): number {
  const { hour } = resortClock(t);
  return Math.max(ramp(17.75, 18.75, hour), 1 - ramp(5.25, 6.25, hour));
}

export const isNight = (t: number) => nightAmount(t) > 0.5;

/** Leatherbacks nest on Grenada's beaches from March to July. */
export function isNestingSeason(t: number): boolean {
  const { month } = resortClock(t);
  return month >= 3 && month <= 7;
}

export function partOfDay(t: number): "morning" | "afternoon" | "evening" {
  const { hour } = resortClock(t);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17.5) return "afternoon";
  return "evening";
}

/** The time `t` falls on, moved to `hour` (decimal) on the same resort day. */
export function atHour(t: number, hour: number): number {
  return t + (hour - resortClock(t).hour) * 3_600_000;
}

const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long" });
const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "long", day: "numeric" });
const monthFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "long", year: "numeric" });

/** "4:10 PM" → "4:10 pm", and on the hour "9 am" */
export const formatTime = (t: number) =>
  timeFmt.format(new Date(t)).replace(":00", "").replace(" AM", " am").replace(" PM", " pm");
export const formatDay = (t: number) => dayFmt.format(new Date(t));
export const formatDate = (t: number) => dateFmt.format(new Date(t));
export const formatMonth = (t: number) => monthFmt.format(new Date(t));

/** A session time written as "9:00" or "16:30", for display: "9 am", "4:30 pm" */
export function sessionLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 || 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

export const sessionHour = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h + m / 60;
};

const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
/** "2026-12-03" at the resort. */
export const dayKey = (t: number) => dayKeyFmt.format(new Date(t));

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

/** Whole months between two times (for the after-stay page). */
export const monthsBetween = (a: number, b: number) => Math.max(0, Math.floor((b - a) / (30.44 * DAY)));
