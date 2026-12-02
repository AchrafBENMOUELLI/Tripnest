import { StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';

/**
 * Everything main.ts sets on the app, in one place, so the e2e tests
 * (which don't run main.ts) get the same validation and CORS.
 */
export function configureApp(app: INestApplication) {
  app.useGlobalPipes(new StandardSchemaValidationPipe()); // validates @Body({ schema }) with Zod
  app.enableCors({ origin: process.env.APP_URL ?? 'http://localhost:3001' });
  return app;
}
