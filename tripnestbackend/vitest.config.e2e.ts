import { defineConfig } from 'vitest/config';
import { testEnv } from './test/support/test-env.js';

// Feature tests: the real API against a real PostgreSQL test database (see test/support/).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'], // lcov is what SonarQube reads
      reportsDirectory: './coverage/e2e',
      include: ['src/**/*.ts'],
      exclude: ['src/generated/**', 'src/**/*.spec.ts', 'src/main.ts'],
    },
    globalSetup: ['test/support/global-setup.ts'],
    env: testEnv, // read by AppModule and PrismaService when they're imported
    fileParallelism: false, // the files share one database and reseed it
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
