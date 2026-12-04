import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn } from './support/test-app.js';

type Item = { id: number; type: string; data: Record<string, unknown>; link: string; readAt: string | null };

/** The bell: who is told what, and reading notifications. Seed: listing 4 belongs to the provider. */
describe('Notifications (feature)', () => {
  let app: INestApplication<App>;
  let traveler: string;
  let host: string;
  let admin: string;
  const http = () => request(app.getHttpServer());
  const bell = async (auth: string) => (await http().get('/notifications').set('Authorization', auth).expect(200)).body as { items: Item[]; unread: number };
  /** Notifications are saved just after the response: wait until `type` shows up. */
  async function waitFor(auth: string, type: string, count = 1) {
    for (let i = 0; i < 40; i++) {
      const { items } = await bell(auth);
      if (items.filter((n) => n.type === type).length >= count) return items;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`No ${type} notification`);
  }

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    [traveler, host, admin] = await Promise.all([signIn(app, SEED.traveler), signIn(app, SEED.provider), signIn(app, SEED.admin)]);
  });
  afterAll(() => app.close());

  it('needs an account (401)', async () => {
    await http().get('/notifications').expect(401);
  });

  it('tells the host about a booking request and its payment, with who and where', async () => {
    const stay = { listingId: 4, startDate: inDays(40), endDate: inDays(42), guests: 1 };
    const { body: booking } = await http().post('/bookings').set('Authorization', traveler).send(stay).expect(201);
    const items = await waitFor(host, 'BOOKING_REQUESTED');
    expect(items[0]).toMatchObject({
      type: 'BOOKING_REQUESTED',
      link: '/provider/bookings',
      readAt: null,
      data: { name: 'Sami Traveler', listingTitle: booking.listing.title },
    });

    await http().post(`/bookings/${booking.id}/pay`).set('Authorization', traveler).expect(200);
    await waitFor(host, 'BOOKING_PAID');

    // The host cancels: the traveler is told, the host isn't told about their own action.
    await http().post(`/bookings/${booking.id}/cancel`).set('Authorization', host).expect(200);
    const travelerItems = await waitFor(traveler, 'BOOKING_CANCELLED');
    expect(travelerItems.find((n) => n.type === 'BOOKING_CANCELLED')).toMatchObject({ link: '/bookings', data: { name: 'Karim' } });
    const { items: hostItems } = await bell(host);
    expect(hostItems.some((n) => n.type === 'BOOKING_CANCELLED')).toBe(false);
  });

  it('tells admins when a review is held, and a friend added to a trip', async () => {
    // Seed: the traveler has a confirmed booking on listing 3 and no review there.
    await http().post('/reviews').set('Authorization', traveler).send({ listingId: 3, rating: 5, comment: 'See www.deals.shop' }).expect(201);
    const adminItems = await waitFor(admin, 'REVIEW_HELD');
    expect(adminItems[0]).toMatchObject({ link: '/admin/reviews', data: { name: 'Sami' } });

    await http().post('/trips/1/members').set('Authorization', traveler).send({ email: SEED.provider }).expect(201);
    const items = await waitFor(host, 'TRIP_ADDED');
    expect(items[0]).toMatchObject({ link: '/trips/1', data: { name: 'Sami Traveler' } });
  });

  it('marks one as read, then all, and only your own', async () => {
    const before = await bell(host);
    expect(before.unread).toBeGreaterThanOrEqual(3);
    const first = before.items[0];

    // Someone else's notification: nothing happens.
    await http().post(`/notifications/${first.id}/read`).set('Authorization', traveler).expect(204);
    expect((await bell(host)).unread).toBe(before.unread);

    await http().post(`/notifications/${first.id}/read`).set('Authorization', host).expect(204);
    const { unread } = (await http().get('/notifications/unread-count').set('Authorization', host).expect(200)).body;
    expect(unread).toBe(before.unread - 1);

    await http().post('/notifications/read-all').set('Authorization', host).expect(204);
    const after = await bell(host);
    expect(after.unread).toBe(0);
    expect(after.items.every((n) => n.readAt !== null)).toBe(true);
  });
});
