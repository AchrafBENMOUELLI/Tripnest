import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/** A host managing their own listings: create, edit, hide, delete, and ownership. */
describe('Host listings (feature)', () => {
  let app: INestApplication<App>;
  let host: string;
  const http = () => request(app.getHttpServer());
  const kayak = {
    type: 'EXPERIENCE',
    title: 'Kayak tour around the lagoon',
    description: 'Paddle through the lagoon with a local guide.',
    price: 65,
    maxGuests: 6,
    durationHours: 3,
    destinationId: 3,
  };

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    host = await signIn(app, SEED.provider);
  });
  afterAll(() => app.close());

  it('lets only hosts create listings (401 / 403)', async () => {
    await http().post('/listings').send(kayak).expect(401);
    await http().post('/listings').set('Authorization', await signIn(app, SEED.traveler)).send(kayak).expect(403);
  });

  it('validates the listing (400)', async () => {
    await http().post('/listings').set('Authorization', host).send({ ...kayak, price: -1 }).expect(400);
    await http().post('/listings').set('Authorization', host).send({ ...kayak, type: 'STAY' }).expect(400); // duration on a stay
    await http().post('/listings').set('Authorization', host).send({ ...kayak, destinationId: 999 }).expect(400);
  });

  it('creates, lists, edits, hides and deletes a listing', async () => {
    const { body: created } = await http().post('/listings').set('Authorization', host).send(kayak).expect(201);
    expect(created).toMatchObject({ title: kayak.title, isActive: true });

    const { body: mine } = await http().get('/listings/mine').set('Authorization', host).expect(200);
    expect(mine.map((l: { id: number }) => l.id)).toContain(created.id);

    const { body: edited } = await http().patch(`/listings/${created.id}`).set('Authorization', host).send({ price: 70 }).expect(200);
    expect(Number(edited.price)).toBe(70);

    // Hidden: gone from the public page and from search.
    await http().patch(`/listings/${created.id}`).set('Authorization', host).send({ isActive: false }).expect(200);
    await http().get(`/listings/${created.id}`).expect(404);
    const { body: search } = await http().get('/listings?q=kayak').expect(200);
    expect(search.total).toBe(0);

    await http().delete(`/listings/${created.id}`).set('Authorization', host).expect(204);
  });

  it("can't touch another host's listing (403)", async () => {
    const otherHost = await signUp(app, 'other-host@test.tn', 'PROVIDER');
    await http().patch('/listings/1').set('Authorization', otherHost).send({ price: 1 }).expect(403);
    await http().delete('/listings/1').set('Authorization', otherHost).expect(403);
  });

  it("can't delete a listing that has bookings (409), only hide it", async () => {
    await http().delete('/listings/3').set('Authorization', host).expect(409);
  });

  it('shows the host the bookings on their listings, and only to hosts', async () => {
    const { body } = await http().get('/bookings/received').set('Authorization', host).expect(200);
    expect(body.length).toBeGreaterThanOrEqual(2);
    expect(body[0].user).toMatchObject({ email: SEED.traveler });
    await http().get('/bookings/received').set('Authorization', await signIn(app, SEED.traveler)).expect(403);
  });
});
