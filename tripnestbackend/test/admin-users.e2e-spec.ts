import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/** The admin's user management, and that roles are enforced on every request. */
describe('Admin users (feature)', () => {
  let app: INestApplication<App>;
  let admin: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    admin = await signIn(app, SEED.admin);
  });
  afterAll(() => app.close());

  it('lists users for admins only, without password hashes', async () => {
    const { body } = await http().get('/users').set('Authorization', admin).expect(200);
    expect(body.map((u: { email: string }) => u.email)).toEqual([SEED.admin, SEED.provider, SEED.traveler]);
    expect(JSON.stringify(body)).not.toContain('passwordHash');
    await http().get('/users').set('Authorization', await signIn(app, SEED.traveler)).expect(403);
  });

  it("can't change or delete their own account (400)", async () => {
    await http().patch('/users/1/role').set('Authorization', admin).send({ role: 'TRAVELER' }).expect(400);
    await http().delete('/users/1').set('Authorization', admin).expect(400);
  });

  it('a role change applies at once: a demoted host loses host routes', async () => {
    const newHost = await signUp(app, 'new-host@test.tn', 'PROVIDER');
    const listing = { type: 'STAY', title: 'Small room', description: 'A simple, quiet room.', price: 50, destinationId: 1 };
    await http().post('/listings').set('Authorization', newHost).send(listing).expect(201);

    const { body: users } = await http().get('/users').set('Authorization', admin).expect(200);
    const id = users.find((u: { email: string }) => u.email === 'new-host@test.tn').id as number;
    await http().patch(`/users/${id}/role`).set('Authorization', admin).send({ role: 'TRAVELER' }).expect(200);

    // Same token, new role: the API reads the role from the database on every request.
    await http().post('/listings').set('Authorization', newHost).send(listing).expect(403);
  });

  it("a deleted user's token stops working (401)", async () => {
    const gone = await signUp(app, 'gone@test.tn');
    const { body: users } = await http().get('/users').set('Authorization', admin).expect(200);
    const id = users.find((u: { email: string }) => u.email === 'gone@test.tn').id as number;
    await http().delete(`/users/${id}`).set('Authorization', admin).expect(204);
    await http().get('/auth/me').set('Authorization', gone).expect(401);
  });
});
