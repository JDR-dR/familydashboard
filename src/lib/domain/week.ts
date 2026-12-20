/**
 * The week runs Friday to Thursday, because the family meets on a Friday.
 * Everything here works on plain ISO date strings (YYYY-MM-DD) in the household
 * timezone, so no Date arithmetic ever drifts across a UTC boundary.
 */

export const TIMEZONE = process.env.APP_TIMEZONE ?? "Africa/Johannesburg";

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** Today in the household timezone, as YYYY-MM-DD. */
export function today(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Days since the epoch for an ISO date, used for all date arithmetic. */
function dayNumber(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function fromDayNumber(n: number): string {
  const d = new Date(n * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return fromDayNumber(dayNumber(iso) + days);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekday(iso: string): number {
  return (((dayNumber(iso) + 4) % 7) + 7) % 7;
}

/**
 * The Friday that starts the week containing this date.
 * Friday itself returns itself; Thursday returns the Friday six days earlier.
 */
export function weekStart(iso: string): string {
  const back = (weekday(iso) + 2) % 7;
  return addDays(iso, -back);
}

/** The Thursday that ends the week containing this date. */
export function weekEnd(iso: string): string {
  return addDays(weekStart(iso), 6);
}

/** The Thursday that ends the week after the one containing this date. */
export function nextWeekEnd(iso: string): string {
  return addDays(weekStart(iso), 13);
}

/** Whole weeks between two dates, counted from the Friday each falls in. */
export function weeksBetween(fromIso: string, toIso: string): number {
  const diff = dayNumber(weekStart(toIso)) - dayNumber(weekStart(fromIso));
  return Math.max(0, Math.round(diff / 7));
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function monthStart(iso: string): string {
  return `${monthKey(iso)}-01`;
}

export function monthEnd(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${monthKey(iso)}-${String(last).padStart(2, "0")}`;
}

export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/* ------------------------------------------------- quarters and years ------ */

/** The four meeting cadences: the Friday coffee, the month, the quarter, the year. */
export type PeriodType = "week" | "month" | "quarter" | "year";

/** 1 to 4. Calendar quarters, so Q1 starts in January. */
export function quarterOf(iso: string): number {
  return Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1;
}

export function quarterKey(iso: string): string {
  return `${iso.slice(0, 4)}-Q${quarterOf(iso)}`;
}

export function quarterStart(iso: string): string {
  const month = (quarterOf(iso) - 1) * 3 + 1;
  return `${iso.slice(0, 4)}-${String(month).padStart(2, "0")}-01`;
}

export function quarterEnd(iso: string): string {
  return monthEnd(addMonths(quarterStart(iso), 2));
}

/** "Q4 2026 · October to December" — the header of the Quarterly Review. */
export function formatQuarter(iso: string): string {
  const quarter = quarterOf(iso);
  const first = (quarter - 1) * 3;
  return `Q${quarter} ${iso.slice(0, 4)} · ${MONTHS_LONG[first]} to ${MONTHS_LONG[first + 2]}`;
}

export function yearStart(iso: string): string {
  return `${iso.slice(0, 4)}-01-01`;
}

export function yearEnd(iso: string): string {
  return `${iso.slice(0, 4)}-12-31`;
}

/* -------------------------------------------------------- the meetings ---- */

export const MONTHLY_MEETING_DAY = 26;

/** The next monthly meeting: the 26th of this month, or of next month once it has passed. */
export function nextMonthlyMeeting(now = today()): string {
  const day = Number(now.slice(8, 10));
  const month = day > MONTHLY_MEETING_DAY ? addMonths(monthStart(now), 1) : monthStart(now);
  return `${month.slice(0, 7)}-${MONTHLY_MEETING_DAY}`;
}

/** The month the monthly meeting sets: the one after the meeting. */
export function monthBeingSet(now = today()): string {
  return addMonths(monthStart(nextMonthlyMeeting(now)), 1);
}

/** The next weekly meeting: today if it is Friday, otherwise the coming Friday. */
export function nextWeeklyMeeting(now = today()): string {
  const start = weekStart(now);
  return start === now ? now : addDays(start, 7);
}

/** "Saturday 26 December" — the date of a meeting, spelled out. */
export function formatLongDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return `${days[weekday(iso)]} ${d} ${MONTHS_LONG[m - 1]}`;
}

/** Whole days from one date to another. */
export function daysUntil(iso: string, from: string = today()): number {
  return dayNumber(iso) - dayNumber(from);
}

export function inWindow(iso: string | null, from: string, to: string): boolean {
  if (!iso) return false;
  return iso >= from && iso <= to;
}

/** "15 Sep", or "15 Sep 25" when the year is not the current one. */
export function formatDate(iso: string | null, reference: string = today()): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const sameYear = String(y) === reference.slice(0, 4);
  return `${d} ${MONTHS_SHORT[m - 1]}${sameYear ? "" : ` ${String(y).slice(2)}`}`;
}

/** "Jan" to "Dec", 1-indexed — the chart's axis labels. */
export function monthShort(month: number): string {
  return MONTHS_SHORT[month - 1];
}

export function formatMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
}

/** "Friday 26 Sep to Thursday 2 Oct" — the header of the Weekly Drive. */
export function formatWeekRange(iso: string): string {
  const start = weekStart(iso);
  const end = weekEnd(iso);
  const [, sm, sd] = start.split("-").map(Number);
  const [, em, ed] = end.split("-").map(Number);
  return `Friday ${sd} ${MONTHS_SHORT[sm - 1]} to Thursday ${ed} ${MONTHS_SHORT[em - 1]}`;
}

/** Relative stamp for the activity trail: "today 09:41", "yesterday 18:24", "22 Sep". */
export function formatWhen(at: Date | string, now: Date = new Date()): string {
  const date = typeof at === "string" ? new Date(at) : at;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const iso = `${get("year")}-${get("month")}-${get("day")}`;
  const clock = `${get("hour")}:${get("minute")}`;
  const days = dayNumber(today(now)) - dayNumber(iso);
  if (days === 0) return `today ${clock}`;
  if (days === 1) return `yesterday ${clock}`;
  return formatDate(iso, today(now));
}

/* ------------------------------------------------ experiences by when ---- */

export const EXPERIENCE_WINDOWS = ["This month", "Next month", "This year", "Next year"] as const;
export type ExperienceWindow = (typeof EXPERIENCE_WINDOWS)[number];

/**
 * Which section of the Experiences screen a planned date falls in. A date that
 * has already passed stays in This month, so nothing overdue drops out of view.
 * No date, or a date beyond next year, returns null ("Later or no date").
 */
export function experienceWindow(due: string | null | undefined, now: string = today()): ExperienceWindow | null {
  if (!due) return null;
  if (due <= monthEnd(now)) return "This month";
  if (due <= monthEnd(addMonths(monthStart(now), 1))) return "Next month";
  if (due <= yearEnd(now)) return "This year";
  if (due <= `${Number(now.slice(0, 4)) + 1}-12-31`) return "Next year";
  return null;
}
