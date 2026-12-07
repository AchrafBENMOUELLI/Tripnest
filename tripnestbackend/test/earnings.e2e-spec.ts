import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/**
 * Host earnings: GET /earnings and its CSV. Seed: Karim hosts every listing; Sami has one paid booking (570 TND).
 * Listing 4 (Oasis eco-lodge) is flexible: the host cancelling refunds in full.
 */
describe('Host earnings (feature)', () => {
  let app: INestApplication<App>;
  let traveler: string;
  let host: string;
  const http = () => request(app.getHttpServer());
  const year = new Date().getUTCFullYear();
  const earnings = (who: string, query = '') => http().get(`/earnings${query}`).set('Authorization', who);

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    traveler = await signIn(app, SEED.traveler);
    host = await signIn(app, SEED.provider);
  });
  afterAll(() => app.close());

  it('the host sees the seed payment this year, per month and per listing', async () => {
    const { body } = await earnings(host).expect(200);
    expect(body.year).toBe(year);
    expect(body.years).toEqual([year]);
    expect(body.currencies).toHaveLength(1);
    const tnd = body.currencies[0];
    expect(tnd.currency).toBe('TND');
    expect(tnd.total).toEqual({ paid: 570, refunded: 0, kept: 570, bookings: 1 });
    expect(tnd.months).toHaveLength(12);
    expect(tnd.months[new Date().getUTCMonth()]).toMatchObject({ paid: 570, bookings: 1 });
    expect(tnd.listings).toEqual([expect.objectContaining({ paid: 570, kept: 570, bookings: 1 })]);
  });

  it('a payment then a full refund: paid goes up, the refund comes off, kept is back where it was', async () => {
    const { body: booking } = await http()
      .post('/bookings')
      .set('Authorization', traveler)
      .send({ listingId: 4, startDate: inDays(20), endDate: inDays(22), guests: 1 })
      .expect(201);
    await http().post(`/bookings/${booking.id}/pay`).set('Authorization', traveler).expect(200);
    const total = Number(booking.totalPrice);

    const paid = (await earnings(host).expect(200)).body.currencies[0].total;
    expect(paid).toEqual({ paid: 570 + total, refunded: 0, kept: 570 + total, bookings: 2 });

    await http().post(`/bookings/${booking.id}/cancel`).set('Authorization', host).expect(200);
    const after = (await earnings(host).expect(200)).body.currencies[0];
    expect(after.total).toEqual({ paid: 570 + total, refunded: total, kept: 570, bookings: 2 });
    expect(after.months[new Date().getUTCMonth()].refunded).toBe(total);
    expect(after.listings.find((l: { id: number }) => l.id === 4)).toMatchObject({ paid: total, refunded: total, kept: 0 });
  });

  it('an unpaid booking counts for nothing', async () => {
    const before = (await earnings(host).expect(200)).body.currencies[0].total;
    await http()
      .post('/bookings')
      .set('Authorization', traveler)
      .send({ listingId: 4, startDate: inDays(40), endDate: inDays(41), guests: 1 })
      .expect(201);
    expect((await earnings(host).expect(200)).body.currencies[0].total).toEqual(before);
  });

  it('another host sees only their own money (none), another year is empty', async () => {
    const other = await signUp(app, 'other-host@earnings.test', 'PROVIDER');
    expect((await earnings(other).expect(200)).body).toEqual({ year, years: [], currencies: [] });
    expect((await earnings(host, `?year=${year - 5}`).expect(200)).body).toMatchObject({ year: year - 5, currencies: [] });
  });

  it('travelers get 403, signed-out visitors 401, a bad year 400', async () => {
    await earnings(traveler).expect(403);
    await http().get('/earnings').expect(401);
    await http().get('/earnings/export').expect(401);
    await earnings(traveler, '/export').expect(403);
    await earnings(host, '?year=abc').expect(400);
    await earnings(host, '/export?lang=de').expect(400);
  });

  it('the CSV: a file to download, one line per booking with money moving, kept adding up to the page', async () => {
    const res = await earnings(host, `/export?year=${year}`).buffer(true).expect(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe(`attachment; filename="tripnest-earnings-${year}.csv"`);
    const text = res.text;
    expect(text.startsWith('﻿Booking,Listing,Traveler,')).toBe(true);
    const lines = text.slice(1).trimEnd().split('\r\n');
    expect(lines).toHaveLength(3); // header + the seed payment + the refunded booking (the unpaid one is left out)
    const kept = lines.slice(1).reduce((sum, line) => sum + Number(line.split(',').at(-2)), 0);
    const page = (await earnings(host).expect(200)).body.currencies[0].total.kept;
    expect(kept).toBe(page);
    expect(lines[1]).toContain('Sami Traveler');
  });

  it('the CSV in French uses ";" and decimal commas', async () => {
    const res = await earnings(host, `/export?year=${year}&lang=fr`).buffer(true).expect(200);
    const [header, first] = res.text.slice(1).split('\r\n');
    expect(header).toBe('Réservation;Annonce;Voyageur;Arrivée;Départ;Payée le;Payé;Remboursée le;Remboursé;Gardé;Devise');
    expect(first).toContain(';570,00;');
  });
});
