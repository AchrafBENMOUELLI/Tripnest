import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CancellationPolicy, Prisma } from '../../generated/prisma/client.js';
import { countrySelect } from '../../common/country-select.js';
import { isPrismaError } from '../../common/prisma-errors.js';
import { DAY_MS } from '../../common/validation.js';
import { MetricsService } from '../../observability/metrics.service.js';
import { AutomationEventsService } from '../automation/automation-events.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { blocksOnDay, blocksOverStay } from '../calendar/blocks.js';
import { tripOf } from '../trips/trip-access.js';
import { requireVerifiedEmail } from '../../common/verified-email.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import { priceStay } from '../listings/pricing.js';
import { refundFor } from './refunds.js';
import type { CreateBookingDto } from './dto/booking.dto.js';

const bookingInclude = {
  listing: {
    select: {
      id: true,
      type: true,
      title: true,
      imageUrls: true,
      providerId: true,
      cancellationPolicy: true,
      destination: { select: { name: true, slug: true, country: { select: countrySelect } } },
    },
  },
  user: { select: { id: true, firstName: true, lastName: true, email: true } },
  trip: { select: { id: true, title: true } },
} satisfies Prisma.BookingInclude;

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
    private readonly events: AutomationEventsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(user: User, dto: CreateBookingDto) {
    requireVerifiedEmail(user);
    try {
      // Serializable: two people booking the same dates at the same moment
      // can't both pass the availability check.
      const booking = await this.prisma.$transaction(
        async (tx) => {
          const listing = await tx.listing.findFirst({
            where: { id: dto.listingId, isActive: true },
            include: { seasons: true },
          });
          if (!listing) throw new NotFoundException('Listing not found');
          if (listing.providerId === user.id) throw new BadRequestException('You cannot book your own listing');
          if (dto.guests > listing.maxGuests) {
            throw new BadRequestException(`This listing allows at most ${listing.maxGuests} guests`);
          }
          if (dto.tripId) {
            const trip = await tx.trip.findFirst({ where: { id: dto.tripId, ...tripOf(user) } });
            if (!trip) throw new NotFoundException('Trip not found');
          }

          const notCancelled = { listingId: listing.id, status: { not: 'CANCELLED' as const } };
          let endDate: Date | null = null;
          let totalPrice: Prisma.Decimal;

          if (listing.type === 'STAY') {
            if (!dto.endDate) throw new BadRequestException('endDate is required for stays');
            endDate = dto.endDate;
            const overlapping = await tx.booking.count({
              where: { ...notCancelled, startDate: { lt: endDate }, endDate: { gt: dto.startDate } },
            });
            const closed = await tx.listingBlock.count({
              where: { listingId: listing.id, ...blocksOverStay(dto.startDate, endDate) },
            });
            if (overlapping > 0 || closed > 0) throw new ConflictException('These dates are not available');
            // Night by night: seasons, weekend price, normal price (see listings/pricing.ts).
            totalPrice = priceStay(listing, dto.startDate, endDate).total;
          } else {
            // Experience: one day, limited places per day.
            const closed = await tx.listingBlock.count({ where: { listingId: listing.id, ...blocksOnDay(dto.startDate) } });
            if (closed > 0) throw new ConflictException('The host has closed this date');
            const dayEnd = new Date(dto.startDate.getTime() + DAY_MS);
            const taken = await tx.booking.aggregate({
              _sum: { guests: true },
              where: { ...notCancelled, startDate: { gte: dto.startDate, lt: dayEnd } },
            });
            const left = listing.maxGuests - (taken._sum.guests ?? 0);
            if (dto.guests > left) throw new ConflictException(`Only ${Math.max(left, 0)} place(s) left on this date`);
            totalPrice = listing.price.mul(dto.guests);
          }

          const booking = await tx.booking.create({
            data: {
              userId: user.id,
              listingId: listing.id,
              tripId: dto.tripId,
              startDate: dto.startDate,
              endDate,
              guests: dto.guests,
              totalPrice,
            },
            include: bookingInclude,
          });
          this.metrics.bookingsCreated.inc({ type: listing.type });
          return booking;
        },
        { isolationLevel: 'Serializable' },
      );
      // After the commit, so n8n reads the saved booking.
      void this.events.booking('booking.created', booking.id);
      void this.notifications.booking('created', booking.id);
      return booking;
    } catch (e) {
      if (isPrismaError(e, 'P2034')) {
        throw new ConflictException('Someone booked at the same time, please try again');
      }
      throw e;
    }
  }

  /** The traveler's own bookings. */
  findMine(user: User) {
    return this.prisma.booking.findMany({
      where: { userId: user.id },
      include: bookingInclude,
      orderBy: { startDate: 'desc' },
    });
  }

  /** Bookings on the provider's listings (admins: every booking). */
  findReceived(user: User) {
    return this.prisma.booking.findMany({
      where: user.role === 'ADMIN' ? {} : { listing: { providerId: user.id } },
      include: bookingInclude,
      orderBy: { startDate: 'desc' },
    });
  }

  findOne(user: User, id: number) {
    return this.findVisible(user, id);
  }

  /**
   * Simulated payment: always succeeds. PENDING + UNPAID -> CONFIRMED + PAID.
   * Replace this with a real payment gateway later.
   */
  async pay(user: User, id: number) {
    const booking = await this.prisma.booking.findFirst({ where: { id, userId: user.id } });
    if (!booking) throw new NotFoundException('Booking not found');
    // Conditional update: paying twice (double click, two tabs) only charges once.
    const { count } = await this.prisma.booking.updateMany({
      where: { id, status: 'PENDING', paymentStatus: 'UNPAID' },
      data: { status: 'CONFIRMED', paymentStatus: 'PAID', paidAt: new Date() },
    });
    if (count === 0) throw new ConflictException(`This booking can't be paid (${booking.status}, ${booking.paymentStatus})`);
    this.metrics.bookingsPaid.inc();
    void this.events.booking('booking.paid', id);
    void this.notifications.booking('paid', id);
    return this.prisma.booking.findUniqueOrThrow({ where: { id }, include: bookingInclude });
  }

  /**
   * What cancelling now would give back: the listing's policy when the traveler cancels,
   * everything when the host or an admin does. Shown before the traveler confirms.
   */
  async refundPreview(user: User, id: number) {
    const booking = await this.findVisible(user, id);
    if (booking.status === 'CANCELLED') throw new ConflictException('Booking is already cancelled');
    const refund = this.refundOf(user, booking);
    return { ...refund, paid: booking.paymentStatus === 'PAID', totalPrice: booking.totalPrice };
  }

  /**
   * The traveler, the listing's provider or an admin can cancel. A paid booking is refunded following
   * the listing's cancellation policy (in full when the host or an admin cancels); it stays PAID
   * when nothing comes back.
   */
  async cancel(user: User, id: number) {
    const booking = await this.findVisible(user, id);
    const refund = this.refundOf(user, booking);
    const paid = booking.paymentStatus === 'PAID';
    const { count } = await this.prisma.booking.updateMany({
      // Unchanged since it was read: two cancellations at once refund only once.
      where: { id, status: { not: 'CANCELLED' }, paymentStatus: booking.paymentStatus },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        ...(paid ? { refundAmount: refund.amount, paymentStatus: refund.amount.gt(0) ? 'REFUNDED' : 'PAID' } : {}),
      },
    });
    if (count === 0) throw new ConflictException('Booking is already cancelled');
    this.metrics.bookingsCancelled.inc();
    void this.events.booking('booking.cancelled', id, { reason: 'cancelled' });
    void this.notifications.booking('cancelled', id, user.id);
    return this.prisma.booking.findUniqueOrThrow({ where: { id }, include: bookingInclude });
  }

  private refundOf(user: User, booking: { userId: number; totalPrice: Prisma.Decimal; startDate: Date; paymentStatus: string; listing: { cancellationPolicy: CancellationPolicy } }) {
    return refundFor({
      policy: booking.listing.cancellationPolicy,
      paid: booking.paymentStatus === 'PAID',
      totalPrice: booking.totalPrice,
      checkIn: booking.startDate,
      byTraveler: booking.userId === user.id,
    });
  }

  /** Puts one of the traveler's bookings into one of their trips, or one shared with them (or takes it out with null). */
  async setTrip(user: User, id: number, tripId: number | null) {
    const booking = await this.prisma.booking.findFirst({ where: { id, userId: user.id } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (tripId !== null) {
      const trip = await this.prisma.trip.findFirst({ where: { id: tripId, ...tripOf(user) } });
      if (!trip) throw new NotFoundException('Trip not found');
    }
    return this.prisma.booking.update({ where: { id }, data: { tripId }, include: bookingInclude });
  }

  /** A booking the user may see: their own, one on their listing, or any for admins. Others are 404. */
  private async findVisible(user: User, id: number) {
    const booking = await this.prisma.booking.findUnique({ where: { id }, include: bookingInclude });
    const allowed =
      booking &&
      (user.role === 'ADMIN' || booking.userId === user.id || booking.listing.providerId === user.id);
    if (!allowed) throw new NotFoundException('Booking not found');
    return booking;
  }
}
