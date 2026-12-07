import { execSync } from 'node:child_process';
import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { configureApp } from '../../src/app.setup.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { testEnv } from './test-env.js';

/** Back to the seed data: 3 users, Tunisia + Morocco, 9 listings, 1 trip, 2 bookings, 1 review, 1 favorite. */
export function resetDatabase() {
  execSync('npx tsx prisma/seed.ts', { env: { ...process.env, ...testEnv }, stdio: 'pipe' });
}

/** The real app (AppModule + main.ts setup), without a port. A cheaper password hash keeps sign-ups fast. */
export async function createTestApp(): Promise<INestApplication<App>> {
  const { AppModule } = await import('../../src/app.module.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}

export const PASSWORD = 'password123';
export const SEED = {
  admin: 'admin@tripnest.tn',
  provider: 'provider@tripnest.tn',
  traveler: 'traveler@tripnest.tn',
} as const;

/** Signs in through the real route and returns the Authorization header value. */
export async function signIn(app: INestApplication<App>, email: string, password = PASSWORD) {
  const { body } = await request(app.getHttpServer()).post('/auth/login').send({ email, password }).expect(200);
  return `Bearer ${body.accessToken as string}`;
}

/**
 * Registers a new account (traveler by default) and returns its Authorization header value.
 * The email is marked confirmed, as if the link had been clicked, unless `verified: false`
 * (test/email-verification.e2e-spec.ts follows the real link).
 */
export async function signUp(
  app: INestApplication<App>,
  email: string,
  role: 'TRAVELER' | 'PROVIDER' = 'TRAVELER',
  { verified = true } = {},
) {
  const { body } = await request(app.getHttpServer())
    .post('/auth/register')
    .send({ email, password: PASSWORD, firstName: 'Test', lastName: 'User', role })
    .expect(201);
  if (verified) {
    await app.get(PrismaService).user.update({ where: { id: body.user.id as number }, data: { emailVerifiedAt: new Date() } });
  }
  return `Bearer ${body.accessToken as string}`;
}

/** "YYYY-MM-DD" n days from today: bookings in tests must be in the future. */
export function inDays(n: number) {
  return new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
}
