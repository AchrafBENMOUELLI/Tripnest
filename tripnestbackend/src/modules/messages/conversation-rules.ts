import { DAY_MS } from '../../common/validation.js';

/** A conversation stays open this long after the stay's last day, or after the booking was cancelled. */
export const OPEN_DAYS_AFTER = 30;
/** Longest message, in characters. */
export const MAX_MESSAGE_LENGTH = 2000;
/** An unread message is emailed after this long, if its reader isn't on the site. */
export const EMAIL_AFTER_MS = 10 * 60 * 1000;

type BookingDates = { status: string; startDate: Date; endDate: Date | null; cancelledAt: Date | null };

/**
 * When the conversation stops taking new messages (it can still be read):
 * 30 days after cancelling, else 30 days after the last day (check-out, or the experience's day).
 */
export function closesAt(b: BookingDates): Date {
  const from = b.status === 'CANCELLED' ? (b.cancelledAt ?? b.startDate) : (b.endDate ?? b.startDate);
  return new Date(from.getTime() + OPEN_DAYS_AFTER * DAY_MS);
}

export const isOpen = (b: BookingDates, now = new Date()) => now < closesAt(b);

/** Which side of the booking this user is on; null for anyone else (they get a 404). */
export function sideOf(b: { userId: number; listing: { providerId: number } }, userId: number): 'traveler' | 'host' | null {
  if (b.userId === userId) return 'traveler';
  if (b.listing.providerId === userId) return 'host';
  return null;
}

/** The other person in the conversation. */
export const otherId = (b: { userId: number; listing: { providerId: number } }, userId: number) =>
  b.userId === userId ? b.listing.providerId : b.userId;
