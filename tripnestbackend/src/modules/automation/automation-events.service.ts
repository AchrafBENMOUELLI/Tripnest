import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { bookingSnapshotInclude, toBookingSnapshot } from './booking-snapshot.js';
import {
  personSelect,
  reviewSnapshotInclude,
  toPerson,
  toReviewSnapshot,
  toTripSnapshot,
  tripSnapshotInclude,
} from './social-snapshots.js';

export type BookingEvent = 'booking.created' | 'booking.paid' | 'booking.cancelled';
export type AutomationEvent = BookingEvent | 'trip.member_added' | 'review.replied' | 'account.two_factor' | 'account.verify_email';
/** Why a booking was cancelled: by someone through the site, or by the "unpaid booking" workflow. */
export type CancelReason = 'cancelled' | 'unpaid';

const TIMEOUT_MS = 3000;

/**
 * Tells n8n what happened (N8N_WEBHOOK_URL), so its workflows can send the emails.
 * Off when the variable is empty (tests, CI). Never fails the request that triggered it:
 * n8n being down only logs a warning.
 */
@Injectable()
export class AutomationEventsService {
  private readonly logger = new Logger('Automation');

  constructor(private readonly prisma: PrismaService) {}

  /** Resolves once sent (or skipped); never rejects. Callers don't wait for it: `void events.booking(...)`. */
  booking(event: BookingEvent, bookingId: number, extra: { reason?: CancelReason } = {}): Promise<void> {
    return this.send(event, `booking ${bookingId}`, async () => {
      const booking = await this.prisma.booking.findUniqueOrThrow({ where: { id: bookingId }, include: bookingSnapshotInclude });
      return { ...extra, booking: toBookingSnapshot(booking) };
    });
  }

  /** The owner added a friend to their trip: the friend gets an email. */
  tripMemberAdded(tripId: number, memberId: number): Promise<void> {
    return this.send('trip.member_added', `trip ${tripId}`, async () => {
      const trip = await this.prisma.trip.findUniqueOrThrow({ where: { id: tripId }, include: tripSnapshotInclude });
      const member = await this.prisma.user.findUniqueOrThrow({ where: { id: memberId }, select: personSelect });
      return { trip: toTripSnapshot(trip), member: toPerson(member) };
    });
  }

  /** A host answered a review for the first time: its author gets an email. */
  reviewReplied(reviewId: number): Promise<void> {
    return this.send('review.replied', `review ${reviewId}`, async () => {
      const review = await this.prisma.review.findUniqueOrThrow({ where: { id: reviewId }, include: reviewSnapshotInclude });
      return { review: toReviewSnapshot(review) };
    });
  }

  /** Two-step sign-in was turned on or off (by the user, or by an admin): the user gets an email. */
  twoFactorChanged(userId: number, enabled: boolean, { byAdmin = false } = {}): Promise<void> {
    return this.send('account.two_factor', `user ${userId}`, async () => {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: personSelect });
      return { user: toPerson(user), enabled, byAdmin, link: `${process.env.APP_URL ?? 'http://localhost:3001'}/profile` };
    });
  }

  /** A link to confirm the email given at sign-up, written in the visitor's language. */
  verifyEmail(userId: number, link: string, lang: 'en' | 'fr' | 'ar'): Promise<void> {
    return this.send('account.verify_email', `user ${userId}`, async () => {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: personSelect });
      return { user: toPerson(user), link, lang };
    });
  }

  private async send(event: AutomationEvent, what: string, payload: () => Promise<object>): Promise<void> {
    const url = process.env.N8N_WEBHOOK_URL;
    if (!url) return;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, occurredAt: new Date().toISOString(), ...(await payload()) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) this.logger.warn(`n8n answered ${res.status} to ${event} for ${what}`);
    } catch (e) {
      this.logger.warn(`Couldn't send ${event} for ${what} to n8n: ${(e as Error).message}`);
    }
  }
}
