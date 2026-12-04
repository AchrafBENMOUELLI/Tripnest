import type { ListingCalendar } from "@/types";

/** "2027-04" for the current month (UTC, like the API's days). */
export function currentMonth(now = new Date()) {
  return now.toISOString().slice(0, 7);
}

/** "2027-04" from ?month=, or the current month when missing or malformed. */
export function readMonth(value: string | undefined, now = new Date()) {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : currentMonth(now);
}

/** The month before (-1) or after (+1). */
export function shiftMonth(month: string, by: number) {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export type CalendarDay = {
  date: string; // "YYYY-MM-DD"
  closed: { reason: string | null } | null;
  /** Stays: the booking covering this night. */
  stay: { id: number; name: string; confirmed: boolean; arrives: boolean } | null;
  /** Experiences: places taken that day. */
  taken: number;
  pendingOnly: boolean;
};

/**
 * The month as weeks of 7 cells (Monday first), null for the days before the 1st and after the last.
 * Closed days: first to last day included. A stay covers its nights: check-in day up to the day before check-out.
 */
export function monthGrid(calendar: ListingCalendar, month: string): (CalendarDay | null)[] {
  const [year, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const day = (iso: string) => iso.slice(0, 10);

  const cells: (CalendarDay | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const block = calendar.blocks.find((b) => day(b.startDate) <= date && date <= day(b.endDate));
    const stay = calendar.bookings.find((b) => b.endDate && day(b.startDate) <= date && date < day(b.endDate));
    const sameDay = calendar.bookings.filter((b) => !b.endDate && day(b.startDate) === date);
    cells.push({
      date,
      closed: block ? { reason: block.reason } : null,
      stay: stay
        ? { id: stay.id, name: stay.user.firstName, confirmed: stay.status === "CONFIRMED", arrives: day(stay.startDate) === date }
        : null,
      taken: sameDay.reduce((sum, b) => sum + b.guests, 0),
      pendingOnly: sameDay.length > 0 && sameDay.every((b) => b.status !== "CONFIRMED"),
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
