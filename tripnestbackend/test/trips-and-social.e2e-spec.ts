import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn } from './support/test-app.js';

/** Trips, reviews and favorites: the traveler's own space. */
describe('Trips, reviews and favorites (feature)', () => {
  let app: INestApplication<App>;
  let traveler: string;
  let host: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    traveler = await signIn(app, SEED.traveler);
    host = await signIn(app, SEED.provider);
  });
  afterAll(() => app.close());

  describe('trips', () => {
    it("lists the traveler's trips with their bookings and currency", async () => {
      const { body: trips } = await http().get('/trips').set('Authorization', traveler).expect(200);
      expect(trips).toHaveLength(1);
      expect(trips[0]._count.bookings).toBe(2);
      const { body: trip } = await http().get('/trips/1').set('Authorization', traveler).expect(200);
      expect(trip.bookings[0].listing.destination.country.currency).toBe('TND');
    });

    it("hides someone else's trip (404)", async () => {
      await http().get('/trips/1').set('Authorization', host).expect(404);
    });

    it('creates, edits and deletes a trip, keeping its bookings', async () => {
      const { body: trip } = await http()
        .post('/trips')
        .set('Authorization', traveler)
        .send({ title: 'North coast weekend', startDate: inDays(60), endDate: inDays(62), destinationIds: [1, 2] })
        .expect(201);
      expect(trip.destinations).toHaveLength(2);

      const { body: edited } = await http().patch(`/trips/${trip.id}`).set('Authorization', traveler).send({ notes: 'Bring a scarf' }).expect(200);
      expect(edited.notes).toBe('Bring a scarf');

      // Move booking 1 into the new trip, then delete the trip: the booking stays.
      await http().patch('/bookings/1/trip').set('Authorization', traveler).send({ tripId: trip.id }).expect(200);
      await http().delete(`/trips/${trip.id}`).set('Authorization', traveler).expect(204);
      const { body: booking } = await http().get('/bookings/1').set('Authorization', traveler).expect(200);
      expect(booking.trip).toBeNull();
    });

    it('refuses bad trips and bookings that are not yours', async () => {
      await http()
        .post('/trips')
        .set('Authorization', traveler)
        .send({ title: 'Backwards', startDate: inDays(10), endDate: inDays(5) })
        .expect(400);
      await http().patch('/bookings/1/trip').set('Authorization', traveler).send({ tripId: 999 }).expect(404);
      await http().patch('/bookings/1/trip').set('Authorization', host).send({ tripId: null }).expect(404);
    });
  });

  describe('reviews', () => {
    it('lets a traveler review a listing they booked and paid for, once', async () => {
      // Seed: booking 1 on the Djerba bungalow (3) is confirmed.
      const { body } = await http()
        .post('/reviews')
        .set('Authorization', traveler)
        .send({ listingId: 3, rating: 4, comment: 'Lovely, steps from the beach.' })
        .expect(201);
      expect(body.rating).toBe(4);
      await http().post('/reviews').set('Authorization', traveler).send({ listingId: 3, rating: 5, comment: 'Again!' }).expect(409);

      const { body: listing } = await http().get('/listings/3').expect(200);
      expect(listing).toMatchObject({ averageRating: 4, reviewCount: 1 });
    });

    it('refuses a review without a confirmed booking (403) and a bad rating (400)', async () => {
      await http().post('/reviews').set('Authorization', traveler).send({ listingId: 5, rating: 5, comment: 'Never went' }).expect(403);
      await http().post('/reviews').set('Authorization', traveler).send({ listingId: 3, rating: 6, comment: 'Too good' }).expect(400);
    });

    it('holds a review with a link until an admin approves it', async () => {
      const admin = await signIn(app, SEED.admin);
      const { body: mine } = await http().get('/reviews/mine').set('Authorization', traveler).expect(200);
      const previous = mine.find((r: { listing: { id: number } }) => r.listing.id === 3);
      await http().delete(`/reviews/${previous.id}`).set('Authorization', traveler).expect(204);

      const { body: held } = await http()
        .post('/reviews')
        .set('Authorization', traveler)
        .send({ listingId: 3, rating: 5, comment: 'Cheaper if you book on www.mydeals.shop' })
        .expect(201);
      expect(held).toMatchObject({ status: 'FLAGGED', flagReason: 'Contains a link or an email address' });

      // Hidden from the listing, its rating and its host; the author and the admins still see it.
      const { body: published } = await http().get('/reviews?listingId=3').expect(200);
      expect(published).toHaveLength(0);
      await http().get('/listings/3').expect(200).expect(({ body }) => expect(body).toMatchObject({ reviewCount: 0, reviews: [] }));
      const { body: received } = await http().get('/reviews/received').set('Authorization', host).expect(200);
      expect(received.map((r: { id: number }) => r.id)).not.toContain(held.id);
      await http().put(`/reviews/${held.id}/reply`).set('Authorization', host).send({ reply: 'Thanks!' }).expect(404);
      const { body: stillMine } = await http().get('/reviews/mine').set('Authorization', traveler).expect(200);
      expect(stillMine.find((r: { id: number }) => r.id === held.id).status).toBe('FLAGGED');

      await http().get('/reviews/flagged').set('Authorization', traveler).expect(403);
      const { body: flagged } = await http().get('/reviews/flagged').set('Authorization', admin).expect(200);
      expect(flagged.map((r: { id: number }) => r.id)).toEqual([held.id]);

      await http().put(`/reviews/${held.id}/approve`).set('Authorization', host).expect(403);
      await http().put(`/reviews/${held.id}/approve`).set('Authorization', admin).expect(200).expect(({ body }) => {
        expect(body).toMatchObject({ status: 'PUBLISHED', flagReason: null });
      });
      await http().get('/listings/3').expect(200).expect(({ body }) => expect(body).toMatchObject({ reviewCount: 1, averageRating: 5 }));
      await http().put('/reviews/999/approve').set('Authorization', admin).expect(404);
    });

    it("lets only the author or an admin delete a review", async () => {
      await http().delete('/reviews/1').set('Authorization', host).expect(403);
      await http().delete('/reviews/1').set('Authorization', await signIn(app, SEED.admin)).expect(204);
    });
  });

  describe('favorites', () => {
    it('saves and removes a favorite (idempotent)', async () => {
      await http().put('/users/me/favorites/4').set('Authorization', traveler).expect(204);
      await http().put('/users/me/favorites/4').set('Authorization', traveler).expect(204);
      let { body } = await http().get('/users/me/favorites').set('Authorization', traveler).expect(200);
      expect(body.map((f: { listingId: number }) => f.listingId).sort()).toEqual([2, 4]);

      await http().delete('/users/me/favorites/4').set('Authorization', traveler).expect(204);
      ({ body } = await http().get('/users/me/favorites').set('Authorization', traveler).expect(200));
      expect(body.map((f: { listingId: number }) => f.listingId)).toEqual([2]);
    });

    it('answers 404 for an unknown listing', async () => {
      await http().put('/users/me/favorites/9999').set('Authorization', traveler).expect(404);
    });
  });

  it('updates the profile, photo link included', async () => {
    const { body } = await http()
      .patch('/users/me')
      .set('Authorization', traveler)
      .send({ phone: '+216 20 000 000', avatarUrl: 'https://example.com/me.jpg' })
      .expect(200);
    expect(body).toMatchObject({ phone: '+216 20 000 000', avatarUrl: 'https://example.com/me.jpg' });
    await http().patch('/users/me').set('Authorization', traveler).send({ avatarUrl: 'not a link' }).expect(400);
  });
});
