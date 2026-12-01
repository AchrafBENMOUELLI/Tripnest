import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { countrySelect } from '../../common/country-select.js';
import { isPrismaError } from '../../common/prisma-errors.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import type { CreateTripDto, UpdateTripDto } from './dto/trip.dto.js';

const tripInclude = {
  destinations: { select: { id: true, name: true, slug: true, imageUrl: true, country: { select: countrySelect } } },
  bookings: {
    orderBy: { startDate: 'asc' },
    include: {
      listing: {
        select: {
          id: true,
          type: true,
          title: true,
          imageUrls: true,
          destination: { select: { name: true, slug: true, country: { select: countrySelect } } },
        },
      },
    },
  },
} satisfies Prisma.TripInclude;

// Every query is scoped to the user: someone else's trip is simply "not found".
@Injectable()
export class TripsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(user: User) {
    return this.prisma.trip.findMany({
      where: { userId: user.id },
      include: { destinations: tripInclude.destinations, _count: { select: { bookings: true } } },
      orderBy: { startDate: 'asc' },
    });
  }

  async findOne(user: User, id: number) {
    const trip = await this.prisma.trip.findFirst({ where: { id, userId: user.id }, include: tripInclude });
    if (!trip) throw new NotFoundException('Trip not found');
    return trip;
  }

  async create(user: User, { destinationIds, ...data }: CreateTripDto) {
    try {
      return await this.prisma.trip.create({
        data: { ...data, userId: user.id, destinations: { connect: destinationIds.map((id) => ({ id })) } },
        include: tripInclude,
      });
    } catch (e) {
      if (isPrismaError(e, 'P2025')) throw new BadRequestException('Unknown destination');
      throw e;
    }
  }

  async update(user: User, id: number, { destinationIds, ...data }: UpdateTripDto) {
    const trip = await this.findOne(user, id);
    const startDate = data.startDate ?? trip.startDate;
    const endDate = data.endDate ?? trip.endDate;
    if (endDate < startDate) throw new BadRequestException('endDate must be on or after startDate');
    try {
      return await this.prisma.trip.update({
        where: { id },
        data: {
          ...data,
          destinations: destinationIds ? { set: destinationIds.map((d) => ({ id: d })) } : undefined,
        },
        include: tripInclude,
      });
    } catch (e) {
      if (isPrismaError(e, 'P2025')) throw new BadRequestException('Unknown destination');
      throw e;
    }
  }

  /** Deleting a trip keeps its bookings; they're just no longer attached to a trip. */
  async remove(user: User, id: number) {
    await this.findOne(user, id);
    await this.prisma.trip.delete({ where: { id } });
  }
}
