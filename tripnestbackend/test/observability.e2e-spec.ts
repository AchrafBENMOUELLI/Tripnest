import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn } from './support/test-app.js';

/** What Prometheus and Docker health checks rely on: /health, /ready and /metrics. */
describe('Health and metrics (feature)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());
  const scrape = async () => (await http().get('/metrics').expect(200)).text;

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('answers /health without signing in', async () => {
    const { body } = await http().get('/health').expect(200);
    expect(body).toEqual({ status: 'ok' });
  });

  it('reports the database as up on /ready', async () => {
    const { body } = await http().get('/ready').expect(200);
    expect(body).toMatchObject({ status: 'ok', info: { database: { status: 'up' } } });
  });

  it('serves Prometheus metrics without signing in, in the text format', async () => {
    const res = await http().get('/metrics').expect(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('process_cpu_seconds_total'); // default Node.js metrics
    expect(res.text).toContain('nodejs_eventloop_lag_seconds');
  });

  it('times requests by route pattern and status, never by raw URL', async () => {
    await http().get('/listings/1').expect(200);
    await http().get('/listings/9999').expect(404);
    await http().get('/auth/me').expect(401); // rejected by the guard: still counted
    const metrics = await scrape();
    expect(metrics).toMatch(/http_request_duration_seconds_count\{method="GET",route="\/listings\/:id",status_code="200"\} \d+/);
    expect(metrics).toMatch(/route="\/listings\/:id",status_code="404"/);
    expect(metrics).toMatch(/route="\/auth\/me",status_code="401"/);
    expect(metrics).not.toContain('route="/listings/1"');
    expect(metrics).not.toMatch(/route="\/metrics"/); // scrapes aren't counted
  });

  it('counts sign-ins and bookings for the dashboard', async () => {
    await http().post('/auth/login').send({ email: SEED.traveler, password: 'wrong' }).expect(401);
    const traveler = await signIn(app, SEED.traveler);
    const { body } = await http()
      .post('/bookings')
      .set('Authorization', traveler)
      .send({ listingId: 4, startDate: inDays(20), endDate: inDays(22), guests: 1 })
      .expect(201);
    await http().post(`/bookings/${body.id}/pay`).set('Authorization', traveler).expect(200);
    await http().post(`/bookings/${body.id}/cancel`).set('Authorization', traveler).expect(200);

    const metrics = await scrape();
    expect(metrics).toContain('tripnest_logins_total{result="failure"} 1');
    expect(metrics).toContain('tripnest_logins_total{result="success"} 1');
    expect(metrics).toContain('tripnest_bookings_created_total{type="STAY"} 1');
    expect(metrics).toContain('tripnest_bookings_paid_total 1');
    expect(metrics).toContain('tripnest_bookings_cancelled_total 1');
  });
});
