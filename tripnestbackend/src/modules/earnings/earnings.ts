/**
 * A host's earnings, computed from their paid bookings (pure functions, unit-tested).
 *
 * The rule: a payment counts in the month it was paid, a refund in the month of the cancellation,
 * so each month shows what really came in and went out, and a past month never changes.
 * Months are UTC months. Amounts are in cents while adding up (no float drift), units on the way out.
 * Currencies are never added together: a host with places in two countries gets two blocks.
 */

export interface Payment {
  bookingId: number;
  listingId: number;
  listingTitle: string;
  currency: string;
  traveler: string;
  startDate: Date;
  endDate: Date | null;
  paidAt: Date;
  /** Cents. */
  paid: number;
  /** When it was cancelled with money back (null otherwise). */
  refundedAt: Date | null;
  /** Cents, 0 when nothing came back. */
  refunded: number;
}

export interface Totals {
  paid: number;
  refunded: number;
  kept: number;
  /** Bookings paid in the period. */
  bookings: number;
}
export interface MonthTotals extends Totals {
  /** 1 to 12. */
  month: number;
}
export interface ListingTotals extends Totals {
  id: number;
  title: string;
}
export interface CurrencyEarnings {
  currency: string;
  total: Totals;
  months: MonthTotals[];
  listings: ListingTotals[];
}

const yearOf = (d: Date) => d.getUTCFullYear();

/** What a payment brings into `year`: its payment if paid that year, its refund if refunded that year. */
export function inYear(p: Payment, year: number) {
  return {
    paid: yearOf(p.paidAt) === year ? p.paid : 0,
    refunded: p.refundedAt && p.refunded > 0 && yearOf(p.refundedAt) === year ? p.refunded : 0,
  };
}

/** Years with a payment or a refund, newest first. */
export function yearsOf(payments: Payment[]) {
  const years = new Set<number>();
  for (const p of payments) {
    years.add(yearOf(p.paidAt));
    if (p.refundedAt && p.refunded > 0) years.add(yearOf(p.refundedAt));
  }
  return [...years].sort((a, b) => b - a);
}

const zero = (): Totals => ({ paid: 0, refunded: 0, kept: 0, bookings: 0 });
const units = (cents: number) => cents / 100;
function finish<T extends Totals>(t: T): T {
  return { ...t, paid: units(t.paid), refunded: units(t.refunded), kept: units(t.paid - t.refunded) };
}

/** Per currency: the year's total, each month, and each listing (most kept first). */
export function summarize(payments: Payment[], year: number): CurrencyEarnings[] {
  const byCurrency = new Map<string, { total: Totals; months: MonthTotals[]; listings: Map<number, ListingTotals> }>();

  for (const p of payments) {
    const { paid, refunded } = inYear(p, year);
    if (!paid && !refunded) continue;

    let c = byCurrency.get(p.currency);
    if (!c) {
      c = { total: zero(), months: Array.from({ length: 12 }, (_, i) => ({ month: i + 1, ...zero() })), listings: new Map() };
      byCurrency.set(p.currency, c);
    }
    const listing = c.listings.get(p.listingId) ?? { id: p.listingId, title: p.listingTitle, ...zero() };
    c.listings.set(p.listingId, listing);

    for (const t of [c.total, listing]) {
      t.paid += paid;
      t.refunded += refunded;
      if (paid) t.bookings += 1;
    }
    if (paid) {
      const m = c.months[p.paidAt.getUTCMonth()];
      m.paid += paid;
      m.bookings += 1;
    }
    if (refunded) c.months[p.refundedAt!.getUTCMonth()].refunded += refunded;
  }

  return [...byCurrency]
    .map(([currency, c]) => ({
      currency,
      total: finish(c.total),
      months: c.months.map(finish),
      listings: [...c.listings.values()].map(finish).sort((a, b) => b.kept - a.kept || a.title.localeCompare(b.title)),
    }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}

// ---------------------------------------------------------------- CSV

export type CsvLang = 'en' | 'fr' | 'ar';

const HEADERS: Record<CsvLang, string[]> = {
  en: ['Booking', 'Listing', 'Traveler', 'Arrival', 'Departure', 'Paid on', 'Paid', 'Refunded on', 'Refunded', 'Kept', 'Currency'],
  fr: ['Réservation', 'Annonce', 'Voyageur', 'Arrivée', 'Départ', 'Payée le', 'Payé', 'Remboursée le', 'Remboursé', 'Gardé', 'Devise'],
  ar: ['الحجز', 'العرض', 'المسافر', 'الوصول', 'المغادرة', 'تاريخ الدفع', 'المدفوع', 'تاريخ الاسترداد', 'المسترد', 'الصافي', 'العملة'],
};

/**
 * One line per booking with money moving in `year` (paid, refunded or both), oldest first.
 * Paid, Refunded and Kept are the year's figures, so the Kept column adds up to the page's total.
 * French Excel expects ";" between columns and "," in numbers; English and Arabic, "," and ".".
 * Starts with a byte order mark, or Excel reads the accents and the Arabic wrong.
 */
export function toCsv(payments: Payment[], year: number, lang: CsvLang) {
  const sep = lang === 'fr' ? ';' : ',';
  const amount = (cents: number) => {
    const text = (cents / 100).toFixed(2);
    return lang === 'fr' ? text.replace('.', ',') : text;
  };
  const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '');

  const lines = payments
    .map((p) => ({ p, ...inYear(p, year) }))
    .filter((l) => l.paid || l.refunded)
    .sort((a, b) => firstMove(a.p, year) - firstMove(b.p, year) || a.p.bookingId - b.p.bookingId)
    .map(({ p, paid, refunded }) =>
      [
        String(p.bookingId),
        plainText(p.listingTitle),
        plainText(p.traveler),
        day(p.startDate),
        day(p.endDate),
        paid ? day(p.paidAt) : '',
        amount(paid),
        refunded ? day(p.refundedAt) : '',
        amount(refunded),
        amount(paid - refunded),
        p.currency,
      ].map((cell) => csvCell(cell, sep)),
    );

  return '﻿' + [HEADERS[lang], ...lines].map((cells) => cells.join(sep)).join('\r\n') + '\r\n';
}

/** When money first moved in `year`: sorts the lines by date. */
function firstMove(p: Payment, year: number) {
  return yearOf(p.paidAt) === year ? p.paidAt.getTime() : p.refundedAt!.getTime();
}

/** Text people wrote (listing titles, names) starting with = + - @ would run as a formula in a spreadsheet. */
export function plainText(value: string) {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

/** Quotes a cell holding the separator, a quote or a line break. */
export function csvCell(value: string, sep: string) {
  return value.includes(sep) || /["\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}
