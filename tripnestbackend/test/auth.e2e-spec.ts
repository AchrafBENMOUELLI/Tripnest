import type { INestApplication } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, PASSWORD, resetDatabase, SEED, signIn } from './support/test-app.js';

describe('Auth (feature)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('answers on GET / without signing in', async () => {
    await http().get('/').expect(200);
  });

  describe('register', () => {
    const newUser = { email: 'lina@test.tn', password: 'password123', firstName: 'Lina', lastName: 'Haddad' };

    it('creates a traveler and returns a token, never the password hash', async () => {
      const { body } = await http().post('/auth/register').send(newUser).expect(201);
      expect(body.accessToken).toEqual(expect.any(String));
      expect(body.user).toMatchObject({ email: 'lina@test.tn', role: 'TRAVELER' });
      expect(JSON.stringify(body)).not.toContain('passwordHash');
    });

    it('refuses an email that is already used (409)', async () => {
      await http().post('/auth/register').send(newUser).expect(409);
    });

    it('refuses a short password and self-made admins (400)', async () => {
      await http().post('/auth/register').send({ ...newUser, email: 'a@test.tn', password: 'short' }).expect(400);
      await http().post('/auth/register').send({ ...newUser, email: 'b@test.tn', role: 'ADMIN' }).expect(400);
    });
  });

  describe('login and /auth/me', () => {
    it('signs in with the right password (200) and returns the user on /auth/me', async () => {
      const token = await signIn(app, SEED.traveler);
      const { body } = await http().get('/auth/me').set('Authorization', token).expect(200);
      expect(body).toMatchObject({ email: SEED.traveler, role: 'TRAVELER' });
    });

    it('refuses a wrong password and an unknown email with the same 401', async () => {
      const wrong = await http().post('/auth/login').send({ email: SEED.traveler, password: 'nope' }).expect(401);
      const unknown = await http().post('/auth/login').send({ email: 'nobody@test.tn', password: 'nope' }).expect(401);
      expect(wrong.body.message).toBe(unknown.body.message);
    });

    it('needs a valid token for /auth/me (401)', async () => {
      await http().get('/auth/me').expect(401);
      await http().get('/auth/me').set('Authorization', 'Bearer not-a-token').expect(401);
    });
  });

  describe('forgot and reset password', () => {
    // The reset link is "emailed" through the API log: capture it.
    const sentLinks: string[] = [];
    beforeAll(() => {
      vi.spyOn(Logger.prototype, 'log').mockImplementation((message: unknown) => {
        if (typeof message === 'string' && message.includes('reset-password?token=')) sentLinks.push(message);
      });
    });
    afterAll(() => vi.restoreAllMocks());
    const lastToken = () => /token=([\w-]+)/.exec(sentLinks.at(-1) ?? '')?.[1];

    it('answers the same for known and unknown emails', async () => {
      const unknown = await http().post('/auth/forgot-password').send({ email: 'nobody@test.tn' }).expect(200);
      expect(sentLinks).toHaveLength(0);
      const known = await http().post('/auth/forgot-password').send({ email: SEED.provider }).expect(200);
      expect(known.body).toEqual(unknown.body);
      expect(sentLinks).toHaveLength(1);
    });

    it('resets the password once with the link, then the link is dead', async () => {
      const token = lastToken();
      await http().post('/auth/reset-password').send({ token, password: 'brand-new-pass' }).expect(200);
      await signIn(app, SEED.provider, 'brand-new-pass');
      await http().post('/auth/login').send({ email: SEED.provider, password: PASSWORD }).expect(401);
      await http().post('/auth/reset-password').send({ token, password: 'another-pass-1' }).expect(400);
    });

    it('refuses a made-up token (400)', async () => {
      await http().post('/auth/reset-password').send({ token: 'x'.repeat(43), password: 'newpass123' }).expect(400);
    });
  });
});
