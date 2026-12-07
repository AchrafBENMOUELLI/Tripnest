import { Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { AutomationEventsService } from './automation-events.service.js';

/** The events n8n receives: only when N8N_WEBHOOK_URL is set, and never breaking the request that sent them. */
const booking = {
  id: 12,
  status: 'PENDING',
  paymentStatus: 'UNPAID',
  startDate: new Date('2027-06-01T00:00:00.000Z'),
  endDate: new Date('2027-06-04T00:00:00.000Z'),
  guests: 2,
  totalPrice: new Prisma.Decimal(570),
  createdAt: new Date('2026-12-01T10:00:00.000Z'),
  reminderSentAt: null,
  user: { firstName: 'Sami', lastName: 'Traveler', email: 'traveler@tripnest.tn' },
  listing: {
    id: 3,
    title: 'Beach bungalow',
    type: 'STAY',
    provider: { firstName: 'Karim', lastName: 'Provider', email: 'provider@tripnest.tn' },
    destination: { name: 'Djerba', country: { name: 'Tunisia', currency: 'TND' } },
  },
};

const trip = {
  id: 1,
  title: 'Summer in Djerba',
  startDate: new Date('2027-07-01T00:00:00.000Z'),
  endDate: new Date('2027-07-10T00:00:00.000Z'),
  user: { firstName: 'Sami', lastName: 'Traveler', email: 'traveler@tripnest.tn' },
  destinations: [{ name: 'Djerba', country: { name: 'Tunisia' } }],
};
const review = {
  id: 3,
  rating: 4,
  comment: 'Lovely place, a bit noisy.',
  reply: 'Thank you! We added double glazing.',
  user: { firstName: 'Sami', lastName: 'Traveler', email: 'traveler@tripnest.tn' },
  listing: { id: 8, title: 'Riad Dar Zitoun', provider: { firstName: 'Leila', lastName: 'Host', email: 'leila@tripnest.tn' } },
};

function setup() {
  const prisma = {
    booking: { findUniqueOrThrow: vi.fn().mockResolvedValue(booking) },
    trip: { findUniqueOrThrow: vi.fn().mockResolvedValue(trip) },
    user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ firstName: 'Nour', lastName: 'Ben Ali', email: 'nour@example.com' }) },
    review: { findUniqueOrThrow: vi.fn().mockResolvedValue(review) },
  };
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  return { service: new AutomationEventsService(prisma as unknown as PrismaService), prisma, fetchMock, warn };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AutomationEventsService', () => {
  it('does nothing when N8N_WEBHOOK_URL is not set (tests, CI)', async () => {
    vi.stubEnv('N8N_WEBHOOK_URL', '');
    const { service, prisma, fetchMock } = setup();
    await service.booking('booking.created', 12);
    expect(prisma.booking.findUniqueOrThrow).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts the event with what an email needs: people, place, dates and price in its currency', async () => {
    vi.stubEnv('N8N_WEBHOOK_URL', 'http://n8n.test/webhook/tripnest-events');
    const { service, fetchMock } = setup();
    await service.booking('booking.cancelled', 12, { reason: 'unpaid' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://n8n.test/webhook/tripnest-events');
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      event: 'booking.cancelled',
      reason: 'unpaid',
      booking: {
        id: 12,
        startDate: '2027-06-01',
        endDate: '2027-06-04',
        totalPrice: '570.00',
        currency: 'TND',
        listing: { title: 'Beach bungalow', destination: 'Djerba', country: 'Tunisia' },
        traveler: { name: 'Sami Traveler', email: 'traveler@tripnest.tn' },
        host: { name: 'Karim Provider', email: 'provider@tripnest.tn' },
      },
    });
  });

  it('only logs a warning when n8n is down or answers an error', async () => {
    vi.stubEnv('N8N_WEBHOOK_URL', 'http://n8n.test/webhook/tripnest-events');
    const { service, fetchMock, warn } = setup();

    fetchMock.mockRejectedValueOnce(new Error('connect ECONNREFUSED'));
    await expect(service.booking('booking.paid', 12)).resolves.toBeUndefined();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(service.booking('booking.paid', 12)).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('tells n8n a friend was added to a trip, with who to email and the trip link', async () => {
    vi.stubEnv('N8N_WEBHOOK_URL', 'http://n8n.test/webhook/tripnest-events');
    vi.stubEnv('APP_URL', 'http://localhost:3001');
    const { service, fetchMock } = setup();
    await service.tripMemberAdded(1, 9);
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({
      event: 'trip.member_added',
      member: { name: 'Nour Ben Ali', firstName: 'Nour', email: 'nour@example.com' },
      trip: {
        title: 'Summer in Djerba',
        startDate: '2027-07-01',
        endDate: '2027-07-10',
        destinations: ['Djerba, Tunisia'],
        owner: { name: 'Sami Traveler' },
        link: 'http://localhost:3001/trips/1',
      },
    });
  });

  it("tells n8n a host answered a review, with the review, the answer and the listing link", async () => {
    vi.stubEnv('N8N_WEBHOOK_URL', 'http://n8n.test/webhook/tripnest-events');
    vi.stubEnv('APP_URL', 'http://localhost:3001');
    const { service, fetchMock } = setup();
    await service.reviewReplied(3);
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({
      event: 'review.replied',
      review: {
        rating: 4,
        comment: 'Lovely place, a bit noisy.',
        reply: 'Thank you! We added double glazing.',
        listing: { title: 'Riad Dar Zitoun' },
        author: { firstName: 'Sami', email: 'traveler@tripnest.tn' },
        host: { name: 'Leila Host' },
        link: 'http://localhost:3001/listings/8',
      },
    });
  });

  it('tells n8n two-step sign-in was turned off by an admin, with who to email and the profile link', async () => {
    vi.stubEnv('N8N_WEBHOOK_URL', 'http://n8n.test/webhook/tripnest-events');
    vi.stubEnv('APP_URL', 'http://localhost:3001');
    const { service, fetchMock } = setup();
    await service.twoFactorChanged(9, false, { byAdmin: true });
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({
      event: 'account.two_factor',
      user: { name: 'Nour Ben Ali', email: 'nour@example.com' },
      enabled: false,
      byAdmin: true,
      link: 'http://localhost:3001/profile',
    });
  });
});
