import { execSync } from 'node:child_process';
import { testEnv } from './test-env.js';

/** Once before all feature tests: create the test database if needed and apply the real migrations. */
export default function setup() {
  // Safety net: the feature tests reseed (erase) the database they use.
  if (!/test/i.test(new URL(testEnv.DATABASE_URL).pathname)) {
    throw new Error('Refusing to run feature tests: the database name must contain "test".');
  }
  execSync('npx prisma migrate deploy', { env: { ...process.env, ...testEnv }, stdio: 'pipe' });
}
