import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DAY_MS } from '../../common/validation.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import type { CalendarQueryDto, CreateBlockDto } from './dto/calendar.dto.js';

/** The host's calendar: bookings and closed days of one listing, month by month. */
@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async month(user: User, listingId: number, { month }: CalendarQueryDto) {
    const listing = await this.findOwned(user, listingId);
    const { from, to } = month;
    const [bookings, blocks] = await Promise.all([
      this.prisma.booking.findMany({
        where: {
          listingId,
          status: { not: 'CANCELLED' },
          startDate: { lt: to },
          // Stays end on their check-out day; experiences (no endDate) on their start day.
          OR: [{ endDate: { gt: from } }, { endDate: null, startDate: { gte: from } }],
        },
        select: {
          id: true,
          startDate: true,
          endDate: true,
          guests: true,
          status: true,
          paymentStatus: true,
          user: { select: { firstName: true, lastName: true } },
        },
        orderBy: { startDate: 'asc' },
      }),
      this.prisma.listingBlock.findMany({
        where: { listingId, startDate: { lt: to }, endDate: { gte: from } },
        orderBy: { startDate: 'asc' },
      }),
    ]);
    return {
      listing: { id: listing.id, title: listing.title, type: listing.type, maxGuests: listing.maxGuests },
      from,
      to,
      bookings,
      blocks,
    };
  }

  /** Closes days. Refused when travelers already booked any of them: cancel those bookings first. */
  async block(user: User, listingId: number, dto: CreateBlockDto) {
    await this.findOwned(user, listingId);
    const dayAfter = new Date(dto.endDate.getTime() + DAY_MS);
    const booked = await this.prisma.booking.count({
      where: {
        listingId,
        status: { not: 'CANCELLED' },
        OR: [
          { endDate: { gt: dto.startDate }, startDate: { lt: dayAfter } }, // stays
          { endDate: null, startDate: { gte: dto.startDate, lt: dayAfter } }, // experiences
        ],
      },
    });
    if (booked > 0) throw new ConflictException('Travelers have booked some of these days: cancel those bookings first');
    return this.prisma.listingBlock.create({ data: { ...dto, listingId } });
  }

  async unblock(user: User, listingId: number, blockId: number) {
    await this.findOwned(user, listingId);
    const { count } = await this.prisma.listingBlock.deleteMany({ where: { id: blockId, listingId } });
    if (count === 0) throw new NotFoundException('Closed days not found');
  }

  private async findOwned(user: User, id: number) {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing) throw new NotFoundException('Listing not found');
    if (user.role !== 'ADMIN' && listing.providerId !== user.id) {
      throw new ForbiddenException('You can only manage your own listings');
    }
    return listing;
  }
}
