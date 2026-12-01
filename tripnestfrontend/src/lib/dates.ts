// The API sends booking days as UTC midnight ("2027-04-10T00:00:00.000Z"): format them in UTC
// so a day never shifts with the viewer's time zone.
const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "10 Apr 2027" or "10 – 13 Apr 2027". */
export function formatDays(start: string, end?: string | null) {
  return end ? day.formatRange(new Date(start), new Date(end)) : day.format(new Date(start));
}

export function nightsBetween(start: string, end: string) {
  return Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000);
}

const weekdayDay = new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "Sat, 10 Apr" */
export function formatWeekday(iso: string) {
  return weekdayDay.format(new Date(iso));
}

/** Every day from start to end (inclusive), as "YYYY-MM-DD". */
export function daysBetween(start: string, end: string) {
  const days: string[] = [];
  for (let t = Date.parse(start.slice(0, 10)); t <= Date.parse(end.slice(0, 10)); t += 86_400_000) {
    days.push(new Date(t).toISOString().slice(0, 10));
  }
  return days;
}
