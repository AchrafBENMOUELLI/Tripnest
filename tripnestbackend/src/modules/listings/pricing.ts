import { Prisma } from '../../generated/prisma/client.js';
import { DAY_MS } from '../../common/validation.js';

/**
 * The price of a stay, night by night. Used when booking (the saved total) and by the quote the
 * booking card shows, so both always agree. Which price a night gets:
 *   1. a season covering that night (seasons of a listing never overlap)
 *   2. otherwise the weekend price on Friday and Saturday nights, if the host set one
 *   3. otherwise the listing's price
 * Dates are UTC midnights ("2027-07-10"), like every booking date.
 */
export interface PriceRules {
  price: Prisma.Decimal;
  weekendPrice: Prisma.Decimal | null;
  seasons: { name: string; startDate: Date; endDate: Date; price: Prisma.Decimal }[];
}

export type NightKind = 'base' | 'weekend' | 'season';

/** Nights with the same price and reason, grouped for display ("2 weekend nights x 130"). */
export interface QuoteLine {
  kind: NightKind;
  season: string | null; // the season's name, for kind 'season'
  nights: number;
  price: Prisma.Decimal; // per night
  amount: Prisma.Decimal; // nights x price
}

export interface StayQuote {
  nights: number;
  lines: QuoteLine[];
  total: Prisma.Decimal;
}

const FRIDAY = 5;
const SATURDAY = 6;

/** The price of one night (the night starting on `night`) and why. */
export function priceNight(rules: PriceRules, night: Date): { kind: NightKind; season: string | null; price: Prisma.Decimal } {
  const season = rules.seasons.find((s) => s.startDate <= night && night <= s.endDate);
  if (season) return { kind: 'season', season: season.name, price: new Prisma.Decimal(season.price) };
  const day = night.getUTCDay();
  if (rules.weekendPrice !== null && (day === FRIDAY || day === SATURDAY)) {
    return { kind: 'weekend', season: null, price: new Prisma.Decimal(rules.weekendPrice) };
  }
  return { kind: 'base', season: null, price: new Prisma.Decimal(rules.price) };
}

/** The nights from check-in (included) to check-out (excluded), priced and grouped in the order they first appear. */
export function priceStay(rules: PriceRules, checkIn: Date, checkOut: Date): StayQuote {
  const lines: QuoteLine[] = [];
  let nights = 0;
  for (let t = checkIn.getTime(); t < checkOut.getTime(); t += DAY_MS) {
    const { kind, season, price } = priceNight(rules, new Date(t));
    const line = lines.find((l) => l.kind === kind && l.season === season && l.price.equals(price));
    if (line) {
      line.nights += 1;
      line.amount = line.amount.add(price);
    } else {
      lines.push({ kind, season, nights: 1, price, amount: price });
    }
    nights += 1;
  }
  const total = lines.reduce((sum, l) => sum.add(l.amount), new Prisma.Decimal(0));
  return { nights, lines, total };
}
