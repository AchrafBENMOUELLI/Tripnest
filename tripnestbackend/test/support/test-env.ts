import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Feature tests run against their own database, never the dev one:
 * TEST_DATABASE_URL in CI, else a `tripnest_test` database next to the dev one (docker compose, port 5433).
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://tripnest:tripnest@localhost:5433/tripnest_test?schema=public';

export const testEnv = {
  DATABASE_URL: TEST_DATABASE_URL,
  JWT_SECRET: 'e2e-only-secret-never-used-outside-tests-0123456789',
  MFA_ENCRYPTION_KEY: 'e2e-only-mfa-key-never-used-outside-tests-0123456789',
  APP_URL: 'http://localhost:3001',
  AUTOMATION_API_KEY: 'e2e-automation-key',
  N8N_WEBHOOK_URL: '', // no events sent during tests
  OLLAMA_URL: '', // no AI during tests: /ai/search answers 503
  UPLOAD_DIR: join(tmpdir(), 'tripnest-e2e-uploads'), // never the real uploads folder
};
