import type { CancellationPolicy } from "@/types";

/**
 * The cancellation policies, as the API applies them (tripnestbackend/src/modules/bookings/refunds.ts):
 * cancelled before check-in day minus `daysBefore` (midnight UTC), `early` percent back; from then on `late`.
 * Only used to describe a policy before booking: the cancel dialog asks the API for the real amount.
 */
export const POLICIES: Record<CancellationPolicy, { daysBefore: number; early: number; late: number }> = {
  FLEXIBLE: { daysBefore: 1, early: 100, late: 0 },
  MODERATE: { daysBefore: 5, early: 100, late: 50 },
  STRICT: { daysBefore: 7, early: 50, late: 0 },
};

export const POLICY_NAMES = Object.keys(POLICIES) as CancellationPolicy[];

const DAY_MS = 86_400_000;

/**
 * For a check-in date ("YYYY-MM-DD"): the last day the early rate applies ("YYYY-MM-DD", null when already
 * too late on `today`), and both rates.
 */
export function cancellationTerms(policy: CancellationPolicy, checkIn: string, today = new Date().toISOString().slice(0, 10)) {
  const rule = POLICIES[policy];
  // The deadline is midnight starting check-in minus daysBefore, so the day before it is the last early day.
  const lastEarlyDay = new Date(Date.parse(checkIn.slice(0, 10)) - (rule.daysBefore + 1) * DAY_MS).toISOString().slice(0, 10);
  return { ...rule, lastEarlyDay: lastEarlyDay >= today ? lastEarlyDay : null };
}

/** What the host keeps from a booking: what was paid, minus what was refunded. */
export function hostKeeps(b: { paidAt: string | null; totalPrice: string; refundAmount: string | null }) {
  return b.paidAt ? Number(b.totalPrice) - Number(b.refundAmount ?? 0) : 0;
}
