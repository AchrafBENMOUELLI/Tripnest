import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/** The traveler's booking journey: reserve, pay (simulated), cancel and refund. */
describe('Bookings (feature)', () => {
  let app: INestApplication<App>;
  let traveler: string;
  let bookingId: number;
  const http = () => request(app.getHttpServer());
  // The Oasis eco-lodge (listing 4): TND 140 a night, 2 guests max.
  const stay = { listingId: 4, startDate: inDays(30), endDate: inDays(33), guests: 2 };

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    traveler = await signIn(app, SEED.traveler);
  });
  afterAll(() => app.close());

  it('needs an account (401)', async () => {
    await http().post('/bookings').send(stay).expect(401);
  });

  it('books a stay: 3 nights x TND 140, pending payment', async () => {
    const { body } = await http().post('/bookings').set('Authorization', traveler).send(stay).expect(201);
    expect(body).toMatchObject({ status: 'PENDING', paymentStatus: 'UNPAID', guests: 2 });
    expect(Number(body.totalPrice)).toBe(420);
    expect(body.listing.destination.country.currency).toBe('TND');
    bookingId = body.id;
  });

  it('refuses the same dates twice (409)', async () => {
    const other = await signUp(app, 'second-traveler@test.tn');
    await http()
      .post('/bookings')
      .set('Authorization', other)
      .send({ ...stay, startDate: inDays(31), endDate: inDays(32) })
      .expect(409);
  });

  it('books an experience per person and refuses when it is full', async () => {
    // The Sahara tour (7): TND 120 per person, 6 places.
    const day = inDays(40);
    const { body } = await http().post('/bookings').set('Authorization', traveler).send({ listingId: 7, startDate: day, guests: 4 }).expect(201);
    expect(Number(body.totalPrice)).toBe(480);
    await http().post('/bookings').set('Authorization', traveler).send({ listingId: 7, startDate: day, guests: 3 }).expect(409);
  });

  it('refuses invalid bookings (400)', async () => {
    const send = (body: object) => http().post('/bookings').set('Authorization', traveler).send(body);
    await send({ ...stay, startDate: '2020-01-01' }).expect(400); // in the past
    await send({ ...stay, guests: 3 }).expect(400); // more than the listing allows
    await send({ listingId: 4, startDate: inDays(50), guests: 1 }).expect(400); // stay without check-out
    await http().post('/bookings').set('Authorization', await signIn(app, SEED.provider)).send(stay).expect(400); // own listing
  });

  it('shows the booking to its traveler and hides it from others (404)', async () => {
    const { body } = await http().get('/bookings/mine').set('Authorization', traveler).expect(200);
    expect(body.map((b: { id: number }) => b.id)).toContain(bookingId);
    await http().get(`/bookings/${bookingId}`).set('Authorization', traveler).expect(200);
    await http().get(`/bookings/${bookingId}`).set('Authorization', await signUp(app, 'stranger@test.tn')).expect(404);
  });

  it('pays once (simulated): confirmed and paid, a second payment is refused', async () => {
    const { body } = await http().post(`/bookings/${bookingId}/pay`).set('Authorization', traveler).expect(200);
    expect(body).toMatchObject({ status: 'CONFIRMED', paymentStatus: 'PAID' });
    expect(body.paidAt).toEqual(expect.any(String));
    await http().post(`/bookings/${bookingId}/pay`).set('Authorization', traveler).expect(409);
  });

  it('cancels a paid booking with a refund, only once', async () => {
    const { body } = await http().post(`/bookings/${bookingId}/cancel`).set('Authorization', traveler).expect(200);
    expect(body).toMatchObject({ status: 'CANCELLED', paymentStatus: 'REFUNDED' });
    await http().post(`/bookings/${bookingId}/cancel`).set('Authorization', traveler).expect(409);
  });

  it('frees the dates again after a cancellation', async () => {
    await http().post('/bookings').set('Authorization', traveler).send(stay).expect(201);
  });

  it("lets the host cancel a booking on their listing", async () => {
    const { body } = await http().post('/bookings/2/cancel').set('Authorization', await signIn(app, SEED.provider)).expect(200);
    expect(body.status).toBe('CANCELLED');
  });
});
