import type { Prisma } from '../../generated/prisma/client.js';
import { person } from './booking-snapshot.js';

/** What the trip and review emails need, as plain JSON for n8n (same style as the booking snapshot). */

export const personSelect = { firstName: true, lastName: true, email: true } satisfies Prisma.UserSelect;
export const toPerson = person;

const appUrl = () => process.env.APP_URL ?? 'http://localhost:3001';
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

export const tripSnapshotInclude = {
  user: { select: personSelect },
  destinations: { select: { name: true, country: { select: { name: true } } }, orderBy: { name: 'asc' } },
} satisfies Prisma.TripInclude;

export function toTripSnapshot(t: Prisma.TripGetPayload<{ include: typeof tripSnapshotInclude }>) {
  return {
    id: t.id,
    title: t.title,
    startDate: isoDate(t.startDate),
    endDate: isoDate(t.endDate),
    destinations: t.destinations.map((d) => `${d.name}, ${d.country.name}`),
    owner: person(t.user),
    link: `${appUrl()}/trips/${t.id}`,
  };
}

export const reviewSnapshotInclude = {
  user: { select: personSelect },
  listing: { select: { id: true, title: true, provider: { select: personSelect } } },
} satisfies Prisma.ReviewInclude;

export function toReviewSnapshot(r: Prisma.ReviewGetPayload<{ include: typeof reviewSnapshotInclude }>) {
  return {
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    reply: r.reply,
    listing: { id: r.listing.id, title: r.listing.title },
    author: person(r.user),
    host: person(r.listing.provider),
    link: `${appUrl()}/listings/${r.listing.id}`,
  };
}
