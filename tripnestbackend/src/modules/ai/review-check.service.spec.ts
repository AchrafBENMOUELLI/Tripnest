import { Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { OllamaService } from './ollama.service.js';
import { ReviewCheckService } from './review-check.service.js';
import type { ReviewSummaryService } from './review-summary.service.js';

/** The background review check, with a fake database and a fake model. */
const review = { id: 7, listingId: 3, rating: 1, comment: 'The host is a stupid idiot.', status: 'PUBLISHED', checkedAt: null };

function setup({ row = review as object | null, answer = { verdict: 'ok', quote: '' } as unknown } = {}) {
  const prisma = {
    review: {
      findUnique: vi.fn().mockResolvedValue(row),
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const ollama = { json: vi.fn(() => (answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer))) };
  const summaries = { refresh: vi.fn().mockResolvedValue(undefined) };
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const service = new ReviewCheckService(
    prisma as unknown as PrismaService,
    ollama as unknown as OllamaService,
    summaries as unknown as ReviewSummaryService,
  );
  return { service, prisma, ollama, summaries, warn };
}

beforeEach(() => vi.stubEnv('OLLAMA_URL', 'http://ollama.test'));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('ReviewCheckService', () => {
  it('marks a fine review as checked and leaves it published', async () => {
    const { service, prisma } = setup();
    await expect(service.check(7)).resolves.toBe(false);
    expect(prisma.review.updateMany).toHaveBeenCalledWith({
      where: { id: 7, status: 'PUBLISHED', checkedAt: null },
      data: { checkedAt: expect.any(Date) },
    });
  });

  it('holds a review the model flags with a real quote, with the reason for the admin', async () => {
    const { service, prisma } = setup({ answer: { verdict: 'insulting', quote: 'stupid idiot' } });
    await expect(service.check(7)).resolves.toBe(true);
    expect(prisma.review.updateMany.mock.calls[0][0].data).toEqual({
      checkedAt: expect.any(Date),
      status: 'FLAGGED',
      flagReason: 'The local AI found it insulting: "stupid idiot"',
    });
  });

  it('does nothing with the AI off, so the review is read at the next start', async () => {
    vi.stubEnv('OLLAMA_URL', '');
    const { service, prisma, ollama } = setup();
    await expect(service.check(7)).resolves.toBe(false);
    expect(ollama.json).not.toHaveBeenCalled();
    expect(prisma.review.updateMany).not.toHaveBeenCalled();
  });

  it('skips reviews already read, held or deleted', async () => {
    for (const row of [null, { ...review, checkedAt: new Date() }, { ...review, status: 'FLAGGED' }]) {
      const { service, ollama } = setup({ row });
      await service.check(7);
      expect(ollama.json).not.toHaveBeenCalled();
    }
  });

  it('never throws when the model fails: the review stays published and unchecked', async () => {
    const { service, prisma, warn } = setup({ answer: new Error('Ollama is down') });
    await expect(service.check(7)).resolves.toBe(false);
    expect(prisma.review.updateMany).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it('catches up on unchecked reviews at start, refreshing the summary of listings it held a review on', async () => {
    const { service, prisma, ollama, summaries } = setup();
    prisma.review.findMany.mockResolvedValue([
      { id: 7, listingId: 3 },
      { id: 8, listingId: 4 },
    ]);
    ollama.json.mockResolvedValueOnce({ verdict: 'insulting', quote: 'stupid idiot' }).mockResolvedValueOnce({ verdict: 'ok', quote: '' });
    await expect(service.catchUp()).resolves.toBe(2);
    expect(summaries.refresh).toHaveBeenCalledTimes(1);
    expect(summaries.refresh).toHaveBeenCalledWith(3);
  });
});
