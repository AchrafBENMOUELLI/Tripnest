import { StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';
import { MetricsService } from './observability/metrics.service.js';

/**
 * Everything main.ts sets on the app, in one place, so the e2e tests
 * (which don't run main.ts) get the same validation, CORS and request metrics.
 */
export function configureApp(app: INestApplication) {
  app.useGlobalPipes(new StandardSchemaValidationPipe()); // validates @Body({ schema }) with Zod
  app.use(app.get(MetricsService).httpMiddleware()); // times every request for Prometheus
  app.enableCors({ origin: process.env.APP_URL ?? 'http://localhost:3001' });
  return app;
}
