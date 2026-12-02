import 'dotenv/config'; // load .env before AppModule reads process.env
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

async function bootstrap() {
  const app = configureApp(await NestFactory.create(AppModule));
  app.enableShutdownHooks(); // on Ctrl+C / SIGTERM: /ready answers 503 briefly, then Nest closes cleanly
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
