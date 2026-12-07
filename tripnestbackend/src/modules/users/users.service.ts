import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Role } from '../../generated/prisma/client.js';
import { countrySelect } from '../../common/country-select.js';
import { isPrismaError } from '../../common/prisma-errors.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { LiveConnections } from '../messages/live-connections.js';
import type { User } from '../auth/auth.types.js';
import type { UpdateProfileDto } from './dto/user.dto.js';

type NewUser = {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role: Role;
};

// Every query except findCredentials() omits the hash, so it can't leak into a response.
const noHash = { passwordHash: true } as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly live: LiveConnections,
  ) {}

  findById(id: number): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id }, omit: noHash });
  }

  /** For the admin page: every user, and whether two-step sign-in is on (an admin can turn it off). */
  async findAll(): Promise<(User & { twoFactor: boolean })[]> {
    const [users, withApp] = await Promise.all([
      this.prisma.user.findMany({ orderBy: { id: 'asc' }, omit: noHash }),
      this.prisma.mfaAuthenticator.findMany({ where: { confirmed: true }, select: { userId: true } }),
    ]);
    const on = new Set(withApp.map((a) => a.userId));
    return users.map((u) => ({ ...u, twoFactor: on.has(String(u.id)) }));
  }

  /** For sign-in only. */
  async findCredentials(email: string) {
    const found = await this.prisma.user.findUnique({ where: { email } });
    if (!found) return null;
    const { passwordHash, ...user } = found;
    return { user, passwordHash };
  }

  async create(data: NewUser): Promise<User> {
    try {
      return await this.prisma.user.create({ data, omit: noHash });
    } catch (e) {
      // Insert and catch the unique violation: checking first would race.
      if (isPrismaError(e, 'P2002')) throw new ConflictException('Email already registered');
      throw e;
    }
  }

  updateProfile(user: User, dto: UpdateProfileDto): Promise<User> {
    return this.prisma.user.update({ where: { id: user.id }, data: dto, omit: noHash });
  }

  async updateRole(admin: User, id: number, role: Role): Promise<User> {
    if (id === admin.id) throw new BadRequestException('You cannot change your own role');
    try {
      return await this.prisma.user.update({ where: { id }, data: { role }, omit: noHash });
    } catch (e) {
      if (isPrismaError(e, 'P2025')) throw new NotFoundException('User not found');
      throw e;
    }
  }

  /** Deletes the user and everything they own (listings, bookings, trips, reviews). */
  async remove(admin: User, id: number) {
    if (id === admin.id) throw new BadRequestException('You cannot delete yourself');
    try {
      // The two-step sign-in rows aren't linked to User (PrismaMfaStore), so they go by hand.
      const userId = String(id);
      await this.prisma.$transaction([
        this.prisma.user.delete({ where: { id } }),
        this.prisma.mfaAuthenticator.deleteMany({ where: { userId } }),
        this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
        this.prisma.mfaFailure.deleteMany({ where: { userId } }),
      ]);
      this.live.close(id); // an open messages connection would otherwise outlive the account
    } catch (e) {
      if (isPrismaError(e, 'P2025')) throw new NotFoundException('User not found');
      throw e;
    }
  }

  // ---- Favorites ----

  findFavorites(user: User) {
    return this.prisma.favorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        listing: {
          select: {
            id: true, type: true, title: true, price: true, imageUrls: true, isActive: true,
            destination: { select: { name: true, slug: true, country: { select: countrySelect } } },
          },
        },
      },
    });
  }

  /** Idempotent: adding a favorite twice is fine. */
  async addFavorite(user: User, listingId: number) {
    try {
      await this.prisma.favorite.upsert({
        where: { userId_listingId: { userId: user.id, listingId } },
        create: { userId: user.id, listingId },
        update: {},
      });
    } catch (e) {
      if (isPrismaError(e, 'P2003')) throw new NotFoundException('Listing not found');
      throw e;
    }
  }

  async removeFavorite(user: User, listingId: number) {
    await this.prisma.favorite.deleteMany({ where: { userId: user.id, listingId } });
  }
}
