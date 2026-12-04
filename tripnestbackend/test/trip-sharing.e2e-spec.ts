import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/** Trips with friends: the owner (seed traveler, trip 1) shares the trip, friends add their bookings. */
describe('Trip sharing (feature)', () => {
  let app: INestApplication<App>;
  let owner: string;
  let friend: string;
  let stranger: string;
  let friendId: number;
  let ownerId: number;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    owner = await signIn(app, SEED.traveler);
    friend = await signUp(app, 'nadia.friend@example.com');
    stranger = await signUp(app, 'stranger@example.com');
    ownerId = (await http().get('/auth/me').set('Authorization', owner)).body.id;
    friendId = (await http().get('/auth/me').set('Authorization', friend)).body.id;
  });
  afterAll(() => app.close());

  it('adds a friend by the email of their account', async () => {
    const { body } = await http()
      .post('/trips/1/members')
      .set('Authorization', owner)
      .send({ email: '  Nadia.Friend@example.com ' })
      .expect(201);
    expect(body.members).toHaveLength(1);
    expect(body.members[0].user).toMatchObject({ id: friendId, firstName: 'Test' });
    expect(body.user.id).toBe(ownerId);
  });

  it('refuses unknown emails, the owner and people already on the trip', async () => {
    const add = (email: string) => http().post('/trips/1/members').set('Authorization', owner).send({ email });
    await add('nobody@example.com').expect(404);
    await add(SEED.traveler).expect(400);
    await add('nadia.friend@example.com').expect(409);
    await add('not-an-email').expect(400);
  });

  it('shows the trip to the friend, who can add bookings but not change the trip', async () => {
    const { body: trips } = await http().get('/trips').set('Authorization', friend).expect(200);
    expect(trips.map((t: { id: number }) => t.id)).toEqual([1]);
    expect(trips[0]._count.members).toBe(1);

    await http().patch('/trips/1').set('Authorization', friend).send({ notes: 'Mine now' }).expect(403);
    await http().delete('/trips/1').set('Authorization', friend).expect(403);
    await http().post('/trips/1/members').set('Authorization', friend).send({ email: 'stranger@example.com' }).expect(403);
    await http().delete(`/trips/1/members/${ownerId}`).set('Authorization', friend).expect(403);

    await http()
      .post('/bookings')
      .set('Authorization', friend)
      .send({ listingId: 4, startDate: inDays(20), endDate: inDays(22), tripId: 1 })
      .expect(201);
    const { body: trip } = await http().get('/trips/1').set('Authorization', owner).expect(200);
    expect(trip.bookings).toHaveLength(3);
    expect(trip.bookings.map((b: { user: { id: number } }) => b.user.id)).toContain(friendId);
  });

  it('keeps the trip hidden from everyone else', async () => {
    await http().get('/trips/1').set('Authorization', stranger).expect(404);
    await http().post('/trips/1/members').set('Authorization', stranger).send({ email: 'stranger@example.com' }).expect(404);
    await http()
      .post('/bookings')
      .set('Authorization', stranger)
      .send({ listingId: 5, startDate: inDays(20), endDate: inDays(22), tripId: 1 })
      .expect(404);
  });

  it('lets a friend leave: their bookings leave the trip with them', async () => {
    await http().delete(`/trips/1/members/${friendId}`).set('Authorization', friend).expect(204);
    await http().get('/trips/1').set('Authorization', friend).expect(404);
    const { body: mine } = await http().get('/bookings/mine').set('Authorization', friend).expect(200);
    expect(mine[0].trip).toBeNull();
    const { body: trip } = await http().get('/trips/1').set('Authorization', owner).expect(200);
    expect(trip.bookings).toHaveLength(2);
    await http().delete(`/trips/1/members/${friendId}`).set('Authorization', owner).expect(404);
  });

  it('lets the owner remove a friend', async () => {
    await http().post('/trips/1/members').set('Authorization', owner).send({ email: 'stranger@example.com' }).expect(201);
    const strangerId = (await http().get('/auth/me').set('Authorization', stranger)).body.id;
    await http().delete(`/trips/1/members/${strangerId}`).set('Authorization', owner).expect(204);
    await http().get('/trips/1').set('Authorization', stranger).expect(404);
  });
});
