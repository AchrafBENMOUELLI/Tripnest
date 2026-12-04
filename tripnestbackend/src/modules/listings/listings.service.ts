import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { countrySelect } from '../../common/country-select.js';
import { isPrismaError } from '../../common/prisma-errors.js';
import { DAY_MS } from '../../common/validation.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import { blocksOnDay, blocksOverStay } from '../calendar/blocks.js';
import type { CreateListingDto, ListingQueryDto, UpdateListingDto } from './dto/listing.dto.js';

const listingInclude = {
  destination: { select: { id: true, name: true, slug: true, country: { select: countrySelect } } },
  provider: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
} satisfies Prisma.ListingInclude;

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Public search over active listings. */
  async search(query: ListingQueryDto) {
    const { page, pageSize } = query;
    const where: Prisma.ListingWhereInput = {
      isActive: true,
      type: query.type,
      destination:
        query.destination || query.country
          ? { slug: query.destination, country: query.country ? { slug: query.country } : undefined }
          : undefined,
      price: { gte: query.minPrice, lte: query.maxPrice },
      maxGuests: query.guests ? { gte: query.guests } : undefined,
      AND: [
        // Free text matches the listing title, its destination or its country.
        query.q
          ? {
              OR: [
                { title: { contains: query.q, mode: 'insensitive' } },
                { destination: { name: { contains: query.q, mode: 'insensitive' } } },
                { destination: { country: { name: { contains: query.q, mode: 'insensitive' } } } },
              ],
            }
          : {},
        ...(await this.availability(query)),
      ],
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.listing.findMany({
        where,
        include: listingInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.listing.count({ where }),
    ]);
    return { items: await this.withRatings(items), total, page, pageSize };
  }

  /**
   * Filters for the requested dates (none without checkIn): stays with no active booking
   * overlapping [checkIn, checkOut), experiences not full on the checkIn day; neither closed by the host.
   * Mirrors the checks in BookingsService.create.
   */
  private async availability(query: ListingQueryDto): Promise<Prisma.ListingWhereInput[]> {
    const { checkIn } = query;
    if (!checkIn) return [];
    const checkOut = query.checkOut ?? new Date(checkIn.getTime() + DAY_MS);
    const guests = query.guests ?? 1;

    // Experiences: places already taken on that day, per listing.
    const taken = await this.prisma.booking.groupBy({
      by: ['listingId'],
      where: { status: { not: 'CANCELLED' }, startDate: checkIn, listing: { type: 'EXPERIENCE' } },
      _sum: { guests: true },
    });
    const capacities = await this.prisma.listing.findMany({
      where: { id: { in: taken.map((t) => t.listingId) } },
      select: { id: true, maxGuests: true },
    });
    const max = new Map(capacities.map((l) => [l.id, l.maxGuests]));
    const full = taken.filter((t) => (t._sum.guests ?? 0) + guests > (max.get(t.listingId) ?? 0)).map((t) => t.listingId);

    return [
      { id: { notIn: full } },
      {
        OR: [
          { type: 'EXPERIENCE', blocks: { none: blocksOnDay(checkIn) } },
          {
            type: 'STAY',
            blocks: { none: blocksOverStay(checkIn, checkOut) },
            bookings: {
              none: { status: { not: 'CANCELLED' }, startDate: { lt: checkOut }, endDate: { gt: checkIn } },
            },
          },
        ],
      },
    ];
  }

  /** Public detail page: an active listing with its latest reviews. */
  async findPublic(id: number) {
    const listing = await this.prisma.listing.findFirst({
      where: { id, isActive: true },
      include: {
        ...listingInclude,
        reviews: {
          where: { status: 'PUBLISHED' }, // reviews held by the review check stay hidden
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } },
        },
      },
    });
    if (!listing) throw new NotFoundException('Listing not found');
    const [rated] = await this.withRatings([listing]);
    return rated;
  }

  /** Every listing, inactive ones included (admin). */
  async findAll() {
    const items = await this.prisma.listing.findMany({ include: listingInclude, orderBy: { id: 'asc' } });
    return this.withRatings(items);
  }

  async findByProvider(providerId: number) {
    const items = await this.prisma.listing.findMany({
      where: { providerId },
      include: listingInclude,
      orderBy: { createdAt: 'desc' },
    });
    return this.withRatings(items);
  }

  async create(user: User, dto: CreateListingDto) {
    try {
      return await this.prisma.listing.create({
        data: { ...dto, providerId: user.id },
        include: listingInclude,
      });
    } catch (e) {
      if (isPrismaError(e, 'P2003')) throw new BadRequestException('Unknown destination');
      throw e;
    }
  }

  async update(user: User, id: number, dto: UpdateListingDto) {
    const listing = await this.findOwned(user, id);
    if (dto.durationHours !== undefined && listing.type !== 'EXPERIENCE') {
      throw new BadRequestException('durationHours is only for experiences');
    }
    try {
      return await this.prisma.listing.update({ where: { id }, data: dto, include: listingInclude });
    } catch (e) {
      if (isPrismaError(e, 'P2003')) throw new BadRequestException('Unknown destination');
      throw e;
    }
  }

  async remove(user: User, id: number) {
    await this.findOwned(user, id);
    const bookings = await this.prisma.booking.count({ where: { listingId: id } });
    if (bookings > 0) {
      throw new ConflictException('This listing has bookings: deactivate it instead (isActive: false)');
    }
    await this.prisma.listing.delete({ where: { id } });
  }

  /** The listing, if the user owns it (admins can manage any listing). */
  private async findOwned(user: User, id: number) {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing) throw new NotFoundException('Listing not found');
    if (user.role !== 'ADMIN' && listing.providerId !== user.id) {
      throw new ForbiddenException('You can only manage your own listings');
    }
    return listing;
  }

  /** Adds averageRating (null if no reviews) and reviewCount to each listing, from published reviews. */
  private async withRatings<T extends { id: number }>(listings: T[]) {
    const stats = await this.prisma.review.groupBy({
      by: ['listingId'],
      where: { listingId: { in: listings.map((l) => l.id) }, status: 'PUBLISHED' },
      _avg: { rating: true },
      _count: { _all: true },
    });
    const byId = new Map(stats.map((s) => [s.listingId, s]));
    return listings.map((l) => {
      const s = byId.get(l.id);
      return {
        ...l,
        averageRating: s?._avg.rating != null ? Math.round(s._avg.rating * 10) / 10 : null,
        reviewCount: s?._count._all ?? 0,
      };
    });
  }
}
