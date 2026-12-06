import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/**
 * Cancellation policies: what comes back when a paid booking is cancelled.
 * Seed: Dar Fatma (listing 1) is strict, the Medina riad (2) moderate, the Oasis eco-lodge (4) flexible.
 */
describe('Cancellation policies (feature)', () => {
  let app: INestApplication<App>;
  let traveler: string;
  let host: string;
  const http = () => request(app.getHttpServer());

  /** Books and pays a stay, and returns the booking. */
  async function paidStay(listingId: number, from: number, nights = 2) {
    const { body } = await http()
      .post('/bookings')
      .set('Authorization', traveler)
      .send({ listingId, startDate: inDays(from), endDate: inDays(from + nights), guests: 1 })
      .expect(201);
    await http().post(`/bookings/${body.id}/pay`).set('Authorization', traveler).expect(200);
    return body as { id: number; totalPrice: string };
  }
  const preview = (id: number, who = traveler) => http().get(`/bookings/${id}/refund`).set('Authorization', who);
  const cancel = (id: number, who = traveler) => http().post(`/bookings/${id}/cancel`).set('Authorization', who).expect(200);

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    traveler = await signIn(app, SEED.traveler);
    host = await signIn(app, SEED.provider);
  });
  afterAll(() => app.close());

  it('moderate, 3 days before check-in: the preview and the cancellation both give half back', async () => {
    const booking = await paidStay(2, 3);
    const half = (Number(booking.totalPrice) / 2).toString();
    const { body: before } = await preview(booking.id).expect(200);
    expect(before).toMatchObject({ policy: 'MODERATE', percent: 50, paid: true, amount: half });

    const { body } = await cancel(booking.id);
    expect(body).toMatchObject({ status: 'CANCELLED', paymentStatus: 'REFUNDED', refundAmount: half });
    await preview(booking.id).expect(409); // already cancelled
  });

  it('moderate, a month ahead: everything back', async () => {
    const booking = await paidStay(2, 30);
    const { body } = await cancel(booking.id);
    expect(body.refundAmount).toBe(booking.totalPrice);
  });

  it('strict, 3 days before: nothing back, and the booking stays paid', async () => {
    const booking = await paidStay(1, 3);
    const { body: before } = await preview(booking.id).expect(200);
    expect(before).toMatchObject({ policy: 'STRICT', percent: 0, amount: '0' });
    const { body } = await cancel(booking.id);
    expect(body).toMatchObject({ status: 'CANCELLED', paymentStatus: 'PAID', refundAmount: '0' });
  });

  it('the host cancelling refunds in full, whatever the policy', async () => {
    const booking = await paidStay(1, 10);
    const { body: before } = await preview(booking.id, host).expect(200);
    expect(before.percent).toBe(100);
    const { body } = await cancel(booking.id, host);
    expect(body).toMatchObject({ paymentStatus: 'REFUNDED', refundAmount: booking.totalPrice });
  });

  it('an unpaid booking has nothing to refund', async () => {
    const { body: booking } = await http()
      .post('/bookings')
      .set('Authorization', traveler)
      .send({ listingId: 4, startDate: inDays(50), endDate: inDays(52), guests: 1 })
      .expect(201);
    const { body } = await preview(booking.id).expect(200);
    expect(body).toMatchObject({ paid: false, amount: '0' });
    const { body: cancelled } = await cancel(booking.id);
    expect(cancelled).toMatchObject({ paymentStatus: 'UNPAID', refundAmount: null });
  });

  it("hides the preview from people who aren't part of the booking", async () => {
    const booking = await paidStay(4, 60);
    await preview(booking.id, await signUp(app, 'refund-stranger@test.tn')).expect(404);
    await http().get(`/bookings/${booking.id}/refund`).expect(401);
  });

  it('lets the host choose the policy, from the three that exist', async () => {
    const { body } = await http().patch('/listings/4').set('Authorization', host).send({ cancellationPolicy: 'STRICT' }).expect(200);
    expect(body.cancellationPolicy).toBe('STRICT');
    await http().patch('/listings/4').set('Authorization', host).send({ cancellationPolicy: 'NONE' }).expect(400);
    const { body: listing } = await http().get('/listings/4').expect(200);
    expect(listing.cancellationPolicy).toBe('STRICT'); // public: travelers see it before booking
  });
});
