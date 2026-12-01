import { Prisma } from '../generated/prisma/client.js';

/**
 * Known Prisma error codes we map to HTTP errors:
 *   P2002 unique constraint, P2003 foreign key, P2025 record not found,
 *   P2034 transaction conflict (serializable isolation).
 */
export function isPrismaError(e: unknown, code: 'P2002' | 'P2003' | 'P2025' | 'P2034'): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === code;
}
