import type { Prisma } from '../../generated/prisma/client.js';

/**
 * Closed days are stored first-to-last day included; a stay uses the nights [startDate, endDate).
 * Shared by bookings, search and the calendar, so the three always agree.
 */

/** Blocks touching a stay from startDate (check-in) to endDate (check-out). */
export function blocksOverStay(startDate: Date, endDate: Date): Prisma.ListingBlockWhereInput {
  return { startDate: { lt: endDate }, endDate: { gte: startDate } };
}

/** Blocks covering one day (an experience). */
export function blocksOnDay(day: Date): Prisma.ListingBlockWhereInput {
  return { startDate: { lte: day }, endDate: { gte: day } };
}
