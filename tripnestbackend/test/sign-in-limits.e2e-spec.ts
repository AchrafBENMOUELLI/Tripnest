import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, PASSWORD, resetDatabase, SEED } from './support/test-app.js';

/**
 * Sign-in limits: 5 failures on an email or 20 from one address lock for a minute.
 * Each test signs in from its own address (X-Forwarded-For, believed from this machine only),
 * so the per-address limit of one test doesn't spill into the next.
 */
describe('Sign-in limits (feature)', () => {
  let app: INestApplication<App>;
  const login = (email: string, password: string, address: string) =>
    request(app.getHttpServer()).post('/auth/login').set('X-Forwarded-For', address).send({ email, password });

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('locks an account after 5 wrong passwords, even for the right one, and says how long to wait', async () => {
    for (let i = 0; i < 5; i++) await login(SEED.traveler, 'wrong-password', '203.0.113.1').expect(401);
    const res = await login(SEED.traveler, PASSWORD, '203.0.113.1').expect(429);
    expect(res.headers['retry-after']).toBe('60');
    expect(res.body).toMatchObject({ message: 'Too many failed sign-ins. Try again in 60 seconds.', retryAfter: 60 });
    // From another address too: the lock is on the account.
    await login(SEED.traveler, PASSWORD, '203.0.113.2').expect(429);
  });

  it('leaves other accounts alone', async () => {
    await login(SEED.provider, PASSWORD, '203.0.113.1').expect(200);
  });

  it('4 wrong passwords then the right one: no lock, and the count starts over', async () => {
    for (let i = 0; i < 4; i++) await login(SEED.admin, 'wrong-password', '203.0.113.3').expect(401);
    await login(SEED.admin, PASSWORD, '203.0.113.3').expect(200);
    for (let i = 0; i < 4; i++) await login(SEED.admin, 'wrong-password', '203.0.113.3').expect(401);
    await login(SEED.admin, PASSWORD, '203.0.113.3').expect(200);
  });

  it('treats unknown emails like real ones, so the limit reveals nothing', async () => {
    for (let i = 0; i < 5; i++) await login('nobody@tripnest.tn', 'wrong-password', '203.0.113.4').expect(401);
    await login('nobody@tripnest.tn', 'wrong-password', '203.0.113.4').expect(429);
  });

  it('locks an address that tries many emails (20 failures)', async () => {
    for (let i = 0; i < 20; i++) await login(`guess${i}@example.com`, 'wrong-password', '198.51.100.9').expect(401);
    await login(SEED.provider, PASSWORD, '198.51.100.9').expect(429);
    await login(SEED.provider, PASSWORD, '198.51.100.10').expect(200); // another address
  });
});
