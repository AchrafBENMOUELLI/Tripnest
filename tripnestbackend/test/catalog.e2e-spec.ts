import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, resetDatabase, SEED, signIn } from './support/test-app.js';

type Listing = { id: number; title: string; type: string; maxGuests: number; price: string; destination: { slug: string; country: { currency: string } } };

/** Public browsing (countries, destinations, search) and the admin's management of places. */
describe('Catalog (feature)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());
  const search = async (query: string) => (await http().get(`/listings?${query}`).expect(200)).body as { items: Listing[]; total: number };
  const ids = (items: Listing[]) => items.map((l) => l.id).sort((a, b) => a - b);

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  describe('countries and destinations (public)', () => {
    it('lists the countries with their currency', async () => {
      const { body } = await http().get('/countries').expect(200);
      expect(body.map((c: { code: string; currency: string }) => `${c.code}:${c.currency}`)).toEqual(['MA:MAD', 'TN:TND']);
    });

    it('filters destinations by country', async () => {
      const { body } = await http().get('/destinations?country=tunisia').expect(200);
      expect(body).toHaveLength(6);
    });

    it('shows a destination with its country, and 404 for an unknown one', async () => {
      const { body } = await http().get('/destinations/djerba').expect(200);
      expect(body.country).toMatchObject({ code: 'TN', currency: 'TND' });
      await http().get('/destinations/atlantis').expect(404);
    });
  });

  describe('listing search', () => {
    it('returns every active listing, paginated', async () => {
      const page = await search('pageSize=4');
      expect(page.total).toBe(9);
      expect(page.items).toHaveLength(4);
    });

    it('filters by type, country, destination and text', async () => {
      expect((await search('type=STAY')).total).toBe(5);
      expect((await search('type=EXPERIENCE')).total).toBe(4);
      expect((await search('country=morocco')).total).toBe(0);
      expect(ids((await search('destination=djerba')).items)).toEqual([3, 8]);
      // Free text also matches the destination name.
      expect(ids((await search('q=tozeur')).items)).toEqual([4, 7]);
    });

    it('filters by guests and price (in the country currency)', async () => {
      const big = await search('guests=5');
      expect(big.items.every((l) => l.maxGuests >= 5)).toBe(true);
      const cheap = await search('maxPrice=60');
      expect(cheap.items.map((l) => Number(l.price))).toEqual(expect.arrayContaining([45, 55]));
      expect(cheap.items.every((l) => Number(l.price) <= 60)).toBe(true);
    });

    it('hides stays already booked on the searched dates', async () => {
      // Seed: the Djerba bungalow (3) is booked 10-13 April 2027.
      expect(ids((await search('type=STAY&checkIn=2027-04-11&checkOut=2027-04-12')).items)).not.toContain(3);
      // Check-out day is free again.
      expect(ids((await search('type=STAY&checkIn=2027-04-13&checkOut=2027-04-15')).items)).toContain(3);
    });

    it('hides experiences that are full on the day', async () => {
      // Seed: 2 of the 6 places on the Sahara tour (7) are taken on 14 April 2027.
      expect(ids((await search('type=EXPERIENCE&checkIn=2027-04-14&guests=5')).items)).not.toContain(7);
      expect(ids((await search('type=EXPERIENCE&checkIn=2027-04-14&guests=4')).items)).toContain(7);
    });

    it('refuses a check-out before the check-in (400)', async () => {
      await http().get('/listings?checkIn=2027-04-14&checkOut=2027-04-10').expect(400);
    });

    it('shows one listing with its reviews, rating and currency', async () => {
      const { body } = await http().get('/listings/1').expect(200);
      expect(body).toMatchObject({ title: 'Dar Fatma guesthouse', averageRating: 5, reviewCount: 1 });
      expect(body.destination.country.currency).toBe('TND');
      expect(body.reviews).toHaveLength(1);
      await http().get('/listings/9999').expect(404);
    });
  });

  describe('admin: countries and destinations', () => {
    it('only lets admins add places (401 / 403)', async () => {
      const country = { code: 'FR', name: 'France', slug: 'france', currency: 'EUR' };
      await http().post('/countries').send(country).expect(401);
      await http().post('/countries').set('Authorization', await signIn(app, SEED.traveler)).send(country).expect(403);
    });

    it('adds a country and a destination, refuses duplicates, deletes in order', async () => {
      const admin = await signIn(app, SEED.admin);
      const { body: france } = await http()
        .post('/countries')
        .set('Authorization', admin)
        .send({ code: 'fr', name: 'France', slug: 'france', currency: 'eur' })
        .expect(201);
      expect(france).toMatchObject({ code: 'FR', currency: 'EUR' }); // normalized to upper case

      await http().post('/countries').set('Authorization', admin).send({ code: 'FR', name: 'France', slug: 'france', currency: 'EUR' }).expect(409);

      const { body: nice } = await http()
        .post('/destinations')
        .set('Authorization', admin)
        .send({ name: 'Nice', slug: 'nice', region: 'Provence', description: 'Seaside city on the French Riviera.', countryId: france.id })
        .expect(201);

      // A country with destinations can't be deleted...
      await http().delete(`/countries/${france.id}`).set('Authorization', admin).expect(409);
      // ...until its destinations are gone.
      await http().delete(`/destinations/${nice.id}`).set('Authorization', admin).expect(204);
      await http().delete(`/countries/${france.id}`).set('Authorization', admin).expect(204);
    });

    it("refuses to delete a destination that still has listings (409)", async () => {
      await http().delete('/destinations/3').set('Authorization', await signIn(app, SEED.admin)).expect(409);
    });
  });
});
