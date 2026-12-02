import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, resetDatabase } from './support/test-app.js';
import { testEnv } from './support/test-env.js';

/**
 * What the n8n workflows call (automation/n8n/workflows): key-protected, never reachable by signing in.
 * Seed: booking 1 is paid (570 TND), booking 2 is pending and unpaid, both made today.
 */
describe('Automation endpoints for n8n (feature)', () => {
  let app: INestApplication<App>;
  const key = { 'x-automation-key': testEnv.AUTOMATION_API_KEY };
  const http = () => request(app.getHttpServer());
  const todayIso = () => new Date().toISOString().slice(0, 10);

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('refuses calls without the key or with a wrong one', async () => {
    await http().get('/automation/unpaid-bookings').expect(401);
    await http().get('/automation/unpaid-bookings').set('x-automation-key', 'guess').expect(401);
  });

  it('lists unpaid bookings with what the reminder email needs', async () => {
    const { body } = await http().get('/automation/unpaid-bookings').set(key).expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      id: 2,
      status: 'PENDING',
      paymentStatus: 'UNPAID',
      currency: 'TND',
      reminderSentAt: null,
      listing: { title: 'Sahara sunset 4x4 tour', destination: 'Tozeur' },
      traveler: { email: 'traveler@tripnest.tn' },
      host: { email: 'provider@tripnest.tn' },
      links: { traveler: 'http://localhost:3001/bookings' },
    });
    expect(body.items[0].ageHours).toBeGreaterThanOrEqual(0);
  });

  it('records a reminder once: a second call keeps the first time', async () => {
    const first = await http().post('/automation/bookings/2/reminder-sent').set(key).expect(200);
    expect(first.body.reminderSentAt).toEqual(expect.any(String));
    const second = await http().post('/automation/bookings/2/reminder-sent').set(key).expect(200);
    expect(second.body.reminderSentAt).toBe(first.body.reminderSentAt);
  });

  it('reports one day of activity, with revenue per currency', async () => {
    const { body } = await http().get(`/automation/daily-report?date=${todayIso()}`).set(key).expect(200);
    expect(body).toMatchObject({
      date: todayIso(),
      bookings: { created: 2, paid: 1 },
      revenue: [{ currency: 'TND', amount: '570.00' }],
      reviews: { count: 1, average: 5 },
      newUsers: 3,
      waitingForPayment: 1,
    });
    await http().get('/automation/daily-report?date=yesterday').set(key).expect(400);
  });

  it('expires an unpaid booking, and only unpaid pending ones', async () => {
    const { body } = await http().post('/automation/bookings/2/expire').set(key).expect(200);
    expect(body).toMatchObject({ id: 2, status: 'CANCELLED', paymentStatus: 'UNPAID' });

    await http().post('/automation/bookings/2/expire').set(key).expect(409); // already cancelled
    await http().post('/automation/bookings/1/expire').set(key).expect(409); // paid
    await http().post('/automation/bookings/9999/expire').set(key).expect(404);
    const { body: after } = await http().get('/automation/unpaid-bookings').set(key).expect(200);
    expect(after.items).toEqual([]);
  });
});
