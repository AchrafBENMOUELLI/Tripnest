import { Prisma } from '../../generated/prisma/client.js';
import type { CancellationPolicy } from '../../generated/prisma/client.js';
import { DAY_MS } from '../../common/validation.js';

/**
 * Cancellation policies: what a traveler gets back when they cancel a paid booking.
 * Cancelled before the deadline (check-in day minus `daysBefore`, midnight UTC): `early` percent; from then on: `late`.
 * The website shows the same table (tripnestfrontend/src/lib/cancellation.ts): keep them in step.
 */
export const POLICIES: Record<CancellationPolicy, { daysBefore: number; early: number; late: number }> = {
  FLEXIBLE: { daysBefore: 1, early: 100, late: 0 },
  MODERATE: { daysBefore: 5, early: 100, late: 50 },
  STRICT: { daysBefore: 7, early: 50, late: 0 },
};

export interface Refund {
  policy: CancellationPolicy;
  /** The first moment the late rate applies. */
  deadline: Date;
  /** Percent of the amount paid that comes back, for this cancellation. */
  percent: number;
  /** What the traveler gets back: 0 when nothing was paid. */
  amount: Prisma.Decimal;
}

/**
 * The refund for cancelling now. A host or an admin cancelling (`byTraveler` false) always refunds in full:
 * the traveler didn't choose it. Used by the cancellation itself and by its preview, so both agree.
 */
export function refundFor(args: {
  policy: CancellationPolicy;
  paid: boolean;
  totalPrice: Prisma.Decimal;
  checkIn: Date;
  byTraveler: boolean;
  now?: Date;
}): Refund {
  const { policy, paid, totalPrice, checkIn, byTraveler, now = new Date() } = args;
  const rule = POLICIES[policy];
  const deadline = new Date(checkIn.getTime() - rule.daysBefore * DAY_MS);
  const percent = !byTraveler ? 100 : now < deadline ? rule.early : rule.late;
  const amount = paid
    ? new Prisma.Decimal(totalPrice).mul(percent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    : new Prisma.Decimal(0);
  return { policy, deadline, percent, amount };
}
