import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/** Host tools: answering reviews, the calendar with closed days, photos and the map. */
describe('Hosting (feature)', () => {
  let app: INestApplication<App>;
  let host: string;
  let traveler: string;
  let otherHost: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    host = await signIn(app, SEED.provider);
    traveler = await signIn(app, SEED.traveler);
    otherHost = await signUp(app, 'other-host@example.com', 'PROVIDER');
  });
  afterAll(() => app.close());

  describe('replies to reviews', () => {
    it("lists the reviews on the host's listings, waiting for an answer", async () => {
      const { body } = await http().get('/reviews/received').set('Authorization', host).expect(200);
      expect(body).toHaveLength(1);
      expect(body[0]).toMatchObject({ id: 1, reply: null, listing: { id: 1 } });
      const { body: none } = await http().get('/reviews/received').set('Authorization', otherHost).expect(200);
      expect(none).toHaveLength(0);
    });

    it('lets only the listing host answer', async () => {
      await http().put('/reviews/1/reply').set('Authorization', traveler).send({ reply: 'Thanks!' }).expect(403);
      await http().put('/reviews/1/reply').set('Authorization', otherHost).send({ reply: 'Thanks!' }).expect(403);
      await http().put('/reviews/1/reply').set('Authorization', host).send({ reply: 'x' }).expect(400);
      await http().put('/reviews/999/reply').set('Authorization', host).send({ reply: 'Thanks!' }).expect(404);
    });

    it('shows the answer on the listing page, and removes it', async () => {
      const { body } = await http()
        .put('/reviews/1/reply')
        .set('Authorization', host)
        .send({ reply: '  Thank you, come back soon!  ' })
        .expect(200);
      expect(body.reply).toBe('Thank you, come back soon!');
      expect(body.repliedAt).toBeTruthy();

      const { body: listing } = await http().get('/listings/1').expect(200);
      expect(listing.reviews[0].reply).toBe('Thank you, come back soon!');

      await http().delete('/reviews/1/reply').set('Authorization', host).expect(204);
      const { body: after } = await http().get('/listings/1').expect(200);
      expect(after.reviews[0].reply).toBeNull();
    });
  });

  describe('calendar and closed days', () => {
    it("shows a month's bookings to the listing host only", async () => {
      const { body } = await http().get('/listings/3/calendar?month=2027-04').set('Authorization', host).expect(200);
      expect(body.listing).toMatchObject({ id: 3, type: 'STAY' });
      expect(body.bookings).toHaveLength(1);
      expect(body.bookings[0]).toMatchObject({ guests: 2, user: { firstName: 'Sami' } });
      expect(body.blocks).toEqual([]);

      await http().get('/listings/3/calendar?month=2027-13').set('Authorization', host).expect(400);
      await http().get('/listings/3/calendar?month=2027-04').set('Authorization', otherHost).expect(403);
      await http().get('/listings/3/calendar?month=2027-04').set('Authorization', traveler).expect(403);
      await http().get('/listings/999/calendar?month=2027-04').set('Authorization', host).expect(404);
    });

    it('refuses to close days travelers already booked, or days in the past', async () => {
      await http()
        .post('/listings/3/blocks')
        .set('Authorization', host)
        .send({ startDate: '2027-04-12', endDate: '2027-04-12' })
        .expect(409);
      await http()
        .post('/listings/3/blocks')
        .set('Authorization', host)
        .send({ startDate: '2020-01-01', endDate: '2020-01-02' })
        .expect(400);
    });

    it('closes days on a stay: no booking, hidden from search, open again after', async () => {
      const { body: block } = await http()
        .post('/listings/3/blocks')
        .set('Authorization', host)
        .send({ startDate: inDays(30), endDate: inDays(32), reason: 'Painting' })
        .expect(201);

      const book = (start: number, end: number) =>
        http().post('/bookings').set('Authorization', traveler).send({ listingId: 3, startDate: inDays(start), endDate: inDays(end) });
      await book(31, 33).expect(409); // nights 31 and 32 are closed
      await book(28, 30).expect(201); // leaves on the first closed day: fine
      await book(33, 35).expect(201); // arrives the day after the last closed day: fine

      const search = (checkIn: number, checkOut: number) =>
        http().get(`/listings?type=STAY&pageSize=50&checkIn=${inDays(checkIn)}&checkOut=${inDays(checkOut)}`);
      const { body: closed } = await search(31, 32).expect(200);
      expect(closed.items.map((l: { id: number }) => l.id)).not.toContain(3);
      const { body: open } = await search(40, 41).expect(200);
      expect(open.items.map((l: { id: number }) => l.id)).toContain(3);

      const { body: month } = await http()
        .get(`/listings/3/calendar?month=${inDays(30).slice(0, 7)}`)
        .set('Authorization', host)
        .expect(200);
      expect(month.blocks.map((b: { id: number }) => b.id)).toContain(block.id);

      await http().delete(`/listings/3/blocks/${block.id}`).set('Authorization', otherHost).expect(403);
      await http().delete(`/listings/3/blocks/${block.id}`).set('Authorization', host).expect(204);
      await http().delete(`/listings/3/blocks/${block.id}`).set('Authorization', host).expect(404);
      await book(30, 32).expect(201);
    });

    it('closes a day on an experience', async () => {
      await http().post('/listings/8/blocks').set('Authorization', host).send({ startDate: inDays(45), endDate: inDays(45) }).expect(201);
      await http().post('/bookings').set('Authorization', traveler).send({ listingId: 8, startDate: inDays(45) }).expect(409);
      await http().post('/bookings').set('Authorization', traveler).send({ listingId: 8, startDate: inDays(46) }).expect(201);
      const { body } = await http().get(`/listings?type=EXPERIENCE&pageSize=50&checkIn=${inDays(45)}`).expect(200);
      expect(body.items.map((l: { id: number }) => l.id)).not.toContain(8);
    });
  });

  describe('photos', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);

    it('saves a photo and serves it as an image', async () => {
      await http().post('/uploads/photos').attach('file', png, 'room.png').expect(401);
      const { body } = await http().post('/uploads/photos').set('Authorization', host).attach('file', png, 'room.png').expect(201);
      expect(body.url).toMatch(/^http:\/\/localhost:\d+\/uploads\/[\w-]+\.png$/);

      const res = await http().get(new URL(body.url).pathname).expect(200);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('refuses files that are not photos, and photos over 5 MB', async () => {
      await http()
        .post('/uploads/photos')
        .set('Authorization', host)
        .attach('file', Buffer.from('<svg onload="alert(1)"></svg>'), 'photo.png')
        .expect(400);
      await http().post('/uploads/photos').set('Authorization', host).expect(400);
      const big = Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]);
      await http().post('/uploads/photos').set('Authorization', host).attach('file', big, 'big.png').expect(413);
    });
  });

  describe('map', () => {
    it('places seeded listings on the map', async () => {
      const { body } = await http().get('/listings/1').expect(200);
      expect(body).toMatchObject({ latitude: 36.8712, longitude: 10.3486 });
    });

    it('needs both coordinates, and clears them with null', async () => {
      const listing = {
        type: 'STAY',
        title: 'Lighthouse room',
        description: 'A room at the top of the old lighthouse.',
        price: 99,
        destinationId: 1,
      };
      await http().post('/listings').set('Authorization', host).send({ ...listing, latitude: 36.8 }).expect(400);
      const { body } = await http()
        .post('/listings')
        .set('Authorization', host)
        .send({ ...listing, latitude: 36.8, longitude: 10.18 })
        .expect(201);
      expect(body).toMatchObject({ latitude: 36.8, longitude: 10.18 });

      await http().patch(`/listings/${body.id}`).set('Authorization', host).send({ latitude: 95, longitude: 10 }).expect(400);
      const { body: cleared } = await http()
        .patch(`/listings/${body.id}`)
        .set('Authorization', host)
        .send({ latitude: null, longitude: null })
        .expect(200);
      expect(cleared).toMatchObject({ latitude: null, longitude: null });
    });
  });
});
