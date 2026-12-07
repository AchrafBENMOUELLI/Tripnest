import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DAY_MS, today } from '../../common/validation.js';
import { MetricsService } from '../../observability/metrics.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AutomationEventsService } from './automation-events.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { bookingSnapshotInclude, toBookingSnapshot } from './booking-snapshot.js';

const unpaid = { status: 'PENDING', paymentStatus: 'UNPAID' } as const;

/** What n8n's workflows read and do through the API. The rules about *when* live in the workflows. */
@Injectable()
export class AutomationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
    private readonly events: AutomationEventsService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Bookings waiting for payment, oldest first, with their age in hours. */
  async unpaidBookings() {
    const bookings = await this.prisma.booking.findMany({
      where: unpaid,
      include: bookingSnapshotInclude,
      orderBy: { createdAt: 'asc' },
    });
    const now = new Date();
    return { items: bookings.map((b) => toBookingSnapshot(b, now)) };
  }

  /** Records that the traveler was reminded, so the workflow doesn't remind them again. */
  async markReminderSent(id: number) {
    await this.prisma.booking.updateMany({ where: { id, reminderSentAt: null }, data: { reminderSentAt: new Date() } });
    return this.snapshot(id);
  }

  /** Cancels a booking that was never paid, which frees its dates. Paid or cancelled ones are left alone (409). */
  async expire(id: number) {
    const { count } = await this.prisma.booking.updateMany({ where: { id, ...unpaid }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
    if (count === 0) {
      const booking = await this.snapshot(id); // 404 if it doesn't exist
      throw new ConflictException(`Booking ${id} is ${booking.status} and ${booking.paymentStatus}: only unpaid pending bookings expire`);
    }
    this.metrics.bookingsCancelled.inc();
    void this.events.booking('booking.cancelled', id, { reason: 'unpaid' });
    void this.notifications.booking('expired', id);
    return this.snapshot(id);
  }

  /** One day of activity (UTC), yesterday by default: the morning email for the admin. */
  async dailyReport(day: Date = new Date(today().getTime() - DAY_MS)) {
    const range = { gte: day, lt: new Date(day.getTime() + DAY_MS) };
    const nextWeek = { gte: range.lt, lt: new Date(range.lt.getTime() + 7 * DAY_MS) };
    const withCurrency = { listing: { select: { destination: { select: { country: { select: { currency: true } } } } } } };

    const [created, paid, reviews, newUsers, arrivals, waitingForPayment] = await Promise.all([
      this.prisma.booking.findMany({ where: { createdAt: range }, select: { listing: { select: { type: true } } } }),
      this.prisma.booking.findMany({ where: { paidAt: range }, select: { totalPrice: true, ...withCurrency } }),
      this.prisma.review.findMany({
        where: { createdAt: range },
        select: { rating: true, comment: true, user: { select: { firstName: true } }, listing: { select: { title: true } } },
        orderBy: { rating: 'asc' },
      }),
      this.prisma.user.count({ where: { createdAt: range } }),
      this.prisma.booking.count({ where: { status: 'CONFIRMED', startDate: nextWeek } }),
      this.prisma.booking.count({ where: unpaid }),
    ]);

    // Revenue per currency: amounts in different currencies are never added together.
    const revenue = new Map<string, number>();
    for (const b of paid) {
      const currency = b.listing.destination.country.currency;
      revenue.set(currency, (revenue.get(currency) ?? 0) + Number(b.totalPrice));
    }

    return {
      date: day.toISOString().slice(0, 10),
      bookings: {
        created: created.length,
        stays: created.filter((b) => b.listing.type === 'STAY').length,
        experiences: created.filter((b) => b.listing.type === 'EXPERIENCE').length,
        paid: paid.length,
      },
      revenue: [...revenue].map(([currency, amount]) => ({ currency, amount: amount.toFixed(2) })),
      reviews: {
        count: reviews.length,
        average: reviews.length ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)) : null,
        items: reviews.map((r) => ({ rating: r.rating, comment: r.comment, author: r.user.firstName, listing: r.listing.title })),
      },
      newUsers,
      arrivalsNext7Days: arrivals,
      waitingForPayment,
    };
  }

  private async snapshot(id: number) {
    const booking = await this.prisma.booking.findUnique({ where: { id }, include: bookingSnapshotInclude });
    if (!booking) throw new NotFoundException('Booking not found');
    return toBookingSnapshot(booking);
  }
}
