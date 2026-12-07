import { Injectable, Logger } from '@nestjs/common';
import type { NotificationType, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';

/** What the website needs to write the sentence, in the reader's language. */
export type NotificationData = {
  name?: string;
  listingTitle?: string;
  tripTitle?: string;
  rating?: number;
  /** Bookings: who reads it, so a cancellation reads "Sami's booking..." or "Your booking...". */
  side?: 'host' | 'traveler';
  /** Two-step sign-in turned off by an admin rather than by the user. */
  by?: 'admin';
};

type NewNotification = { userId: number; type: NotificationType; data: NotificationData; link: string };

const fullName = (u: { firstName: string; lastName: string }) => `${u.firstName} ${u.lastName}`;

/** The bell shows the latest ones; older ones are still kept. */
const LIST_SIZE = 20;

/**
 * The bell in the site's header: what other people did that concerns you.
 * The event methods are called after the change is saved, with `void`: they never throw,
 * so a notification problem never breaks a booking, a review or a trip.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');

  constructor(private readonly prisma: PrismaService) {}

  /** The user's latest notifications and how many are unread. */
  async list(user: User) {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: LIST_SIZE,
        select: { id: true, type: true, data: true, link: true, readAt: true, createdAt: true },
      }),
      this.unreadCount(user),
    ]);
    return { items, unread };
  }

  unreadCount(user: User) {
    return this.prisma.notification.count({ where: { userId: user.id, readAt: null } });
  }

  /** Marks one of the user's notifications as read (someone else's id: nothing happens). */
  async markRead(user: User, id: number) {
    await this.prisma.notification.updateMany({ where: { id, userId: user.id, readAt: null }, data: { readAt: new Date() } });
  }

  async markAllRead(user: User) {
    await this.prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  }

  // ---- Events (never throw) ----

  /** A booking was created, paid, cancelled (by `actorId`) or expired unpaid. */
  booking(event: 'created' | 'paid' | 'cancelled' | 'expired', bookingId: number, actorId?: number): Promise<void> {
    return this.safely(`booking ${bookingId}`, async () => {
      const b = await this.prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: {
          userId: true,
          user: { select: { firstName: true, lastName: true } },
          listing: { select: { id: true, title: true, providerId: true, provider: { select: { firstName: true } } } },
        },
      });
      const forHost = (type: NotificationType): NewNotification => ({
        userId: b.listing.providerId,
        type,
        data: { name: fullName(b.user), listingTitle: b.listing.title, side: 'host' },
        link: '/provider/bookings',
      });
      const forTraveler = (type: NotificationType): NewNotification => ({
        userId: b.userId,
        type,
        data: { name: b.listing.provider.firstName, listingTitle: b.listing.title, side: 'traveler' },
        link: '/bookings',
      });
      if (event === 'created') return [forHost('BOOKING_REQUESTED')];
      if (event === 'paid') return [forHost('BOOKING_PAID')];
      if (event === 'expired') return [forTraveler('BOOKING_EXPIRED')];
      // Cancelled: tell whoever didn't do it (an admin cancelling tells both).
      return [
        ...(actorId !== b.userId ? [forTraveler('BOOKING_CANCELLED')] : []),
        ...(actorId !== b.listing.providerId ? [forHost('BOOKING_CANCELLED')] : []),
      ];
    });
  }

  /** The owner added `memberId` to a trip. */
  tripMemberAdded(tripId: number, memberId: number): Promise<void> {
    return this.safely(`trip ${tripId}`, async () => {
      const trip = await this.trip(tripId);
      return [{ userId: memberId, type: 'TRIP_ADDED', data: { name: fullName(trip.user), tripTitle: trip.title }, link: `/trips/${tripId}` }];
    });
  }

  /** `memberId` left the trip on their own: the owner hears about it. */
  tripMemberLeft(tripId: number, memberId: number): Promise<void> {
    return this.safely(`trip ${tripId}`, async () => {
      const trip = await this.trip(tripId);
      const member = await this.prisma.user.findUniqueOrThrow({ where: { id: memberId }, select: { firstName: true, lastName: true } });
      return [{ userId: trip.userId, type: 'TRIP_LEFT', data: { name: fullName(member), tripTitle: trip.title }, link: `/trips/${tripId}` }];
    });
  }

  /** A review is public (published at once, passed the check, or approved): its host hears about it. */
  reviewPublished(reviewId: number): Promise<void> {
    return this.safely(`review ${reviewId}`, async () => {
      const r = await this.review(reviewId);
      if (r.status !== 'PUBLISHED') return [];
      return [
        {
          userId: r.listing.providerId,
          type: 'REVIEW_RECEIVED',
          data: { name: r.user.firstName, listingTitle: r.listing.title, rating: r.rating },
          link: '/provider/reviews',
        },
      ];
    });
  }

  /** The host answered a review for the first time: its author hears about it. */
  reviewReplied(reviewId: number): Promise<void> {
    return this.safely(`review ${reviewId}`, async () => {
      const r = await this.review(reviewId);
      return [
        {
          userId: r.userId,
          type: 'REVIEW_REPLIED',
          data: { name: r.listing.provider.firstName, listingTitle: r.listing.title },
          link: `/listings/${r.listing.id}`,
        },
      ];
    });
  }

  /** The review check held a review: every admin is told there's one to look at. */
  reviewHeld(reviewId: number): Promise<void> {
    return this.safely(`review ${reviewId}`, async () => {
      const r = await this.review(reviewId);
      const admins = await this.prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } });
      return admins.map((a) => ({
        userId: a.id,
        type: 'REVIEW_HELD' as const,
        data: { name: r.user.firstName, listingTitle: r.listing.title },
        link: '/admin/reviews',
      }));
    });
  }

  /**
   * Two-step sign-in was turned on or off: the account's owner hears about it,
   * so a change they didn't make doesn't go unnoticed.
   */
  twoFactorChanged(userId: number, on: boolean, { byAdmin = false } = {}): Promise<void> {
    return this.safely(`two-step sign-in of user ${userId}`, async () => [
      { userId, type: on ? 'TWO_FACTOR_ON' : 'TWO_FACTOR_OFF', data: byAdmin ? { by: 'admin' } : {}, link: '/profile' },
    ]);
  }

  private trip(id: number) {
    return this.prisma.trip.findUniqueOrThrow({
      where: { id },
      select: { title: true, userId: true, user: { select: { firstName: true, lastName: true } } },
    });
  }

  private review(id: number) {
    return this.prisma.review.findUniqueOrThrow({
      where: { id },
      select: {
        userId: true,
        rating: true,
        status: true,
        user: { select: { firstName: true } },
        listing: { select: { id: true, title: true, providerId: true, provider: { select: { firstName: true } } } },
      },
    });
  }

  /** Builds the notifications and saves them; logs instead of throwing. */
  private async safely(what: string, build: () => Promise<NewNotification[]>): Promise<void> {
    try {
      const rows = await build();
      if (rows.length === 0) return;
      await this.prisma.notification.createMany({
        data: rows.map((n) => ({ ...n, data: n.data as Prisma.InputJsonValue })),
      });
    } catch (e) {
      this.logger.warn(`Couldn't notify about ${what}: ${(e as Error).message}`);
    }
  }
}
