import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/**
 * Weekend and seasonal prices: the quote the booking card shows, the host's seasons, and the booking total.
 * The Medina riad (listing 2): TND 160 a night, TND 200 on Friday and Saturday nights (seed).
 */
describe('Seasonal and weekend prices (feature)', () => {
  let app: INestApplication<App>;
  let host: string;
  let traveler: string;
  const http = () => request(app.getHttpServer());

  // Dates relative to today, so the tests never age: a Thursday at least 60 days ahead.
  const day = (n: number) => {
    const d = new Date(`${inDays(60)}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + ((4 - d.getUTCDay() + 7) % 7) + n); // + n days after that Thursday
    return d.toISOString().slice(0, 10);
  };
  // Thursday to Monday: Thu and Sun nights at 160, Fri and Sat at 200.
  const thuToMon = { checkIn: day(0), checkOut: day(4) };
  // A season on the Sunday night only: the season beats the normal price.
  const season = { name: 'Holiday', startDate: day(3), endDate: day(3), price: 300 };
  const quote = (q: { checkIn: string; checkOut: string }, id = 2) =>
    http().get(`/listings/${id}/quote`).query(q);

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    host = await signIn(app, SEED.provider);
    traveler = await signIn(app, SEED.traveler);
    // The seed's summer season could fall on these dates: start without seasons.
    const { body } = await http().get('/listings/2/seasons').set('Authorization', host).expect(200);
    for (const s of body as { id: number }[]) {
      await http().delete(`/listings/2/seasons/${s.id}`).set('Authorization', host).expect(204);
    }
  });
  afterAll(() => app.close());

  it('quotes a stay night by night, without signing in', async () => {
    const { body } = await quote(thuToMon).expect(200);
    expect(body.nights).toBe(4);
    expect(body.lines).toEqual([
      { kind: 'base', season: null, nights: 2, price: '160', amount: '320' },
      { kind: 'weekend', season: null, nights: 2, price: '200', amount: '400' },
    ]);
    expect(body.total).toBe('720');
  });

  it('refuses quotes that make no sense', async () => {
    await quote({ checkIn: day(4), checkOut: day(0) }).expect(400);
    await quote(thuToMon, 7).expect(400); // an experience: priced per person
    await quote(thuToMon, 999).expect(404);
  });

  it("lets only the listing's host manage its seasons", async () => {
    const otherHost = await signUp(app, 'pricing-host@test.tn', 'PROVIDER');
    await http().post('/listings/2/seasons').set('Authorization', traveler).send(season).expect(403);
    await http().post('/listings/2/seasons').set('Authorization', otherHost).send(season).expect(403);
    await http().get('/listings/2/seasons').set('Authorization', otherHost).expect(403);
    await http().post('/listings/2/seasons').send(season).expect(401);
  });

  it('refuses invalid seasons', async () => {
    const add = (body: object, id = 2) => http().post(`/listings/${id}/seasons`).set('Authorization', host).send(body);
    await add({ ...season, startDate: day(3), endDate: day(2) }).expect(400); // last night before the first
    await add({ ...season, startDate: '2020-01-01', endDate: '2020-01-31' }).expect(400); // already over
    await add({ ...season, price: 0 }).expect(400);
    await add(season, 7).expect(400); // experiences have no nights
  });

  it('adds a season, refuses one that overlaps it, and prices the stay with it', async () => {
    const { body: added } = await http().post('/listings/2/seasons').set('Authorization', host).send(season).expect(201);
    expect(added).toMatchObject({ name: 'Holiday', price: '300' });
    const { body: overlap } = await http()
      .post('/listings/2/seasons')
      .set('Authorization', host)
      .send({ ...season, name: 'Long weekend', startDate: day(1), endDate: day(5) })
      .expect(409);
    expect(overlap.message).toBe('These dates overlap the season "Holiday"');

    const { body } = await quote(thuToMon).expect(200);
    expect(body.lines).toEqual([
      { kind: 'base', season: null, nights: 1, price: '160', amount: '160' },
      { kind: 'weekend', season: null, nights: 2, price: '200', amount: '400' },
      { kind: 'season', season: 'Holiday', nights: 1, price: '300', amount: '300' },
    ]);
    expect(body.total).toBe('860');
  });

  it('saves the same total as the quote when booking', async () => {
    const { body } = await http()
      .post('/bookings')
      .set('Authorization', traveler)
      .send({ listingId: 2, startDate: thuToMon.checkIn, endDate: thuToMon.checkOut, guests: 2 })
      .expect(201);
    expect(body.totalPrice).toBe('860');
  });

  it('removes a season', async () => {
    const { body: seasons } = await http().get('/listings/2/seasons').set('Authorization', host).expect(200);
    expect(seasons).toHaveLength(1);
    await http().delete(`/listings/2/seasons/${seasons[0].id}`).set('Authorization', host).expect(204);
    await http().delete(`/listings/2/seasons/${seasons[0].id}`).set('Authorization', host).expect(404);
  });

  it('sets and clears the weekend price, on stays only', async () => {
    await http().patch('/listings/2').set('Authorization', host).send({ weekendPrice: null }).expect(200);
    const { body } = await quote(thuToMon).expect(200);
    expect(body.total).toBe('640'); // 4 x 160
    const { body: listing } = await http().patch('/listings/2').set('Authorization', host).send({ weekendPrice: 180 }).expect(200);
    expect(listing.weekendPrice).toBe('180');
    await http().patch('/listings/7').set('Authorization', host).send({ weekendPrice: 150 }).expect(400);
  });
});
