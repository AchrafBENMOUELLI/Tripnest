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
import { PrismaService } from '../../prisma/prisma.service.js';
import { AutomationEventsService } from '../automation/automation-events.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { User } from '../auth/auth.types.js';
import type { AddMemberDto, CreateTripDto, UpdateTripDto } from './dto/trip.dto.js';
import { tripOf } from './trip-access.js';

const person = { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } as const;

const tripInclude = {
  user: person, // the owner
  members: { include: { user: person }, orderBy: { createdAt: 'asc' } },
  destinations: { select: { id: true, name: true, slug: true, imageUrl: true, country: { select: countrySelect } } },
  bookings: {
    orderBy: { startDate: 'asc' },
    include: {
      user: person, // who booked it: in a shared trip, not always you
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

// Every query is scoped to the user (owner or member): any other trip is simply "not found".
@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: AutomationEventsService,
    private readonly notifications: NotificationsService,
  ) {}

  findAll(user: User) {
    return this.prisma.trip.findMany({
      where: tripOf(user),
      include: {
        user: person,
        destinations: tripInclude.destinations,
        _count: { select: { bookings: true, members: true } },
      },
      orderBy: { startDate: 'asc' },
    });
  }

  async findOne(user: User, id: number) {
    const trip = await this.prisma.trip.findFirst({ where: { id, ...tripOf(user) }, include: tripInclude });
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
    const trip = await this.findOwned(user, id);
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
    await this.findOwned(user, id);
    await this.prisma.trip.delete({ where: { id } });
  }

  /** The owner shares the trip with a friend, by the email of their TripNest account. The friend gets an email. */
  async addMember(user: User, id: number, { email }: AddMemberDto) {
    const trip = await this.findOwned(user, id);
    const friend = await this.prisma.user.findUnique({ where: { email } });
    if (!friend) throw new NotFoundException('No TripNest account uses this email: ask your friend to sign up first');
    if (friend.id === trip.userId) throw new BadRequestException('You are already on this trip');
    try {
      await this.prisma.tripMember.create({ data: { tripId: id, userId: friend.id } });
    } catch (e) {
      if (isPrismaError(e, 'P2002')) throw new ConflictException('This friend is already on the trip');
      throw e;
    }
    void this.events.tripMemberAdded(id, friend.id);
    void this.notifications.tripMemberAdded(id, friend.id);
    return this.findOne(user, id);
  }

  /**
   * The owner removes a member, or a member leaves. Their bookings stay theirs,
   * but leave the trip: the others no longer see them.
   */
  async removeMember(user: User, id: number, memberId: number) {
    const trip = await this.findOne(user, id);
    if (trip.userId !== user.id && memberId !== user.id) {
      throw new ForbiddenException('Only the owner can remove other people');
    }
    const { count } = await this.prisma.tripMember.deleteMany({ where: { tripId: id, userId: memberId } });
    if (count === 0) throw new NotFoundException('This person is not on the trip');
    await this.prisma.booking.updateMany({ where: { tripId: id, userId: memberId }, data: { tripId: null } });
    if (memberId === user.id) void this.notifications.tripMemberLeft(id, memberId); // left on their own
  }

  /** A trip the user can see, which they must own to change. Members get 403, strangers 404. */
  private async findOwned(user: User, id: number) {
    const trip = await this.prisma.trip.findFirst({ where: { id, ...tripOf(user) } });
    if (!trip) throw new NotFoundException('Trip not found');
    if (trip.userId !== user.id) throw new ForbiddenException('Only the owner can change this trip');
    return trip;
  }
}
