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
