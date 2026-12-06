// The API sends booking days as UTC midnight ("2027-04-10T00:00:00.000Z"): format them in UTC
// so a day never shifts with the viewer's time zone. `locale` comes from messages.locale.

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    formatters.set(key, f);
  }
  return f;
}

/** "10 Apr 2027" or "10 – 13 Apr 2027". */
export function formatDays(start: string, end?: string | null, locale = "en") {
  const day = formatter(locale, { day: "numeric", month: "short", year: "numeric" });
  return end ? day.formatRange(new Date(start), new Date(end)) : day.format(new Date(start));
}

export function nightsBetween(start: string, end: string) {
  return Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000);
}

/** "Sat, 10 Apr" */
export function formatWeekday(iso: string, locale = "en") {
  return formatter(locale, { weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));
}

/** "April 2027" */
export function formatMonth(iso: string, locale = "en") {
  return formatter(locale, { month: "long", year: "numeric" }).format(new Date(iso));
}

/** Every day from start to end (inclusive), as "YYYY-MM-DD". */
export function daysBetween(start: string, end: string) {
  const days: string[] = [];
  for (let t = Date.parse(start.slice(0, 10)); t <= Date.parse(end.slice(0, 10)); t += 86_400_000) {
    days.push(new Date(t).toISOString().slice(0, 10));
  }
  return days;
}

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400],
  ["month", 30 * 86_400],
  ["week", 7 * 86_400],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

/** "5 minutes ago", "yesterday", "il y a 2 heures"... Under a minute: "now". */
export function timeAgo(iso: string, locale = "en", now = Date.now()) {
  const seconds = Math.round((Date.parse(iso) - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of STEPS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.trunc(seconds / size), unit);
  }
  return rtf.format(0, "second");
}

/** Day number and short month apart, for a calendar tile: { day: "10", month: "Apr" }. */
/** "12 May" (en-GB style per locale): a day of the year, no weekday or year. */
export function formatDayMonth(iso: string, locale = "en") {
  return formatter(locale, { day: "numeric", month: "long" }).format(new Date(iso));
}

export function dayAndMonth(iso: string, locale = "en") {
  const date = new Date(iso);
  return { day: formatter(locale, { day: "numeric" }).format(date), month: formatter(locale, { month: "short" }).format(date) };
}
