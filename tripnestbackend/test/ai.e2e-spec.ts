import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

/**
 * Search in plain words. The tests run without Ollama (OLLAMA_URL is empty), like CI: the route must
 * then answer a clear 503 so the site falls back to the normal filters. The reading of sentences is
 * covered by src/modules/ai/search-interpreter.spec.ts.
 */
describe('AI search (feature)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('answers 503 when the local AI is off, without signing in', async () => {
    const { body } = await http().post('/ai/search').send({ query: 'a riad in Marrakech for 2' }).expect(503);
    expect(body.message).toContain('turned off');
  });

  it('refuses an empty or very long search', async () => {
    await http().post('/ai/search').send({ query: '  ' }).expect(400);
    await http().post('/ai/search').send({ query: 'x'.repeat(301) }).expect(400);
    await http().post('/ai/search').send({}).expect(400);
  });
});
