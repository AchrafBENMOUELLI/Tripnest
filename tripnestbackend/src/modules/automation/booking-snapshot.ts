import type { Prisma } from '../../generated/prisma/client.js';

/** Everything an email about a booking needs: who, what, where, when and how much. */
export const bookingSnapshotInclude = {
  user: { select: { firstName: true, lastName: true, email: true } },
  listing: {
    select: {
      id: true,
      title: true,
      type: true,
      provider: { select: { firstName: true, lastName: true, email: true } },
      destination: { select: { name: true, country: { select: { name: true, currency: true } } } },
    },
  },
} satisfies Prisma.BookingInclude;

type BookingWithDetails = Prisma.BookingGetPayload<{ include: typeof bookingSnapshotInclude }>;

const isoDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
export const person = (u: { firstName: string; lastName: string; email: string }) => ({
  name: `${u.firstName} ${u.lastName}`,
  firstName: u.firstName,
  email: u.email,
});

/**
 * The booking as n8n receives it: plain JSON, no ids it can't use, prices as strings with their currency.
 * Shared by the webhook events and the /automation endpoints, so every workflow reads the same shape.
 */
export function toBookingSnapshot(b: BookingWithDetails, now = new Date()) {
  const appUrl = process.env.APP_URL ?? 'http://localhost:3001';
  return {
    id: b.id,
    status: b.status,
    paymentStatus: b.paymentStatus,
    startDate: isoDate(b.startDate),
    endDate: isoDate(b.endDate),
    guests: b.guests,
    totalPrice: b.totalPrice.toFixed(2),
    // What the traveler got back when a paid booking was cancelled (null otherwise).
    refundAmount: b.refundAmount?.toFixed(2) ?? null,
    currency: b.listing.destination.country.currency,
    createdAt: b.createdAt.toISOString(),
    ageHours: Math.floor((now.getTime() - b.createdAt.getTime()) / 3_600_000),
    reminderSentAt: b.reminderSentAt?.toISOString() ?? null,
    listing: {
      id: b.listing.id,
      title: b.listing.title,
      type: b.listing.type,
      destination: b.listing.destination.name,
      country: b.listing.destination.country.name,
    },
    traveler: person(b.user),
    host: person(b.listing.provider),
    links: {
      traveler: `${appUrl}/bookings`,
      host: `${appUrl}/provider/bookings`,
      listing: `${appUrl}/listings/${b.listing.id}`,
    },
  };
}

export type BookingSnapshot = ReturnType<typeof toBookingSnapshot>;
