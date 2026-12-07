import type { INestApplication } from '@nestjs/common';
import type { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import type { App } from 'supertest/types.js';
import { PrismaMfaStore } from '../src/modules/auth/two-factor/prisma-mfa.store.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/test-app.js';

/**
 * The package's own checks for a two-step sign-in store, on PostgreSQL: a code works once, a
 * recovery code works once, parallel wrong guesses can't outrun the lockout (concurrent: true).
 * Each case uses its own made-up user ids, so it needs no reset.
 */
describe('PrismaMfaStore (package contract, PostgreSQL)', () => {
  let app: INestApplication<App>;
  const noRegistry = { registerSource: () => undefined } as unknown as AuthenticationStorage;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  const cases = authenticationStoreContract(() => ({ mfa: new PrismaMfaStore(app.get(PrismaService), noRegistry) }), {
    contracts: ['mfa'],
    concurrent: true,
  });
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_, c) => c.run());
});
