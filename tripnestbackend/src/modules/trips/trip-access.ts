import type { Prisma } from '../../generated/prisma/client.js';
import type { User } from '../auth/auth.types.js';

/** Trips the user can see and add bookings to: their own, and those friends shared with them. */
export function tripOf(user: Pick<User, 'id'>): Prisma.TripWhereInput {
  return { OR: [{ userId: user.id }, { members: { some: { userId: user.id } } }] };
}
