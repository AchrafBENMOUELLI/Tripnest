import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { OllamaService } from './ollama.service.js';
import { ReviewSummaryService } from './review-summary.service.js';

/**
 * Keeping "What guests say" up to date, with a fake database and a fake model:
 * when a summary is written, retried or left empty, and that it never breaks the request behind it.
 */
const reviews = [
  { rating: 5, comment: 'The bed was so comfortable and the view at sunrise was stunning.' },
  { rating: 4, comment: 'Great location and a kind host. The shower pressure was weak.' },
];
const good = { summary: 'Guests love the comfortable bed and the stunning sunrise view.', highlights: ['Comfortable bed', 'Kind host'] };
const madeUp = { summary: 'Guests love the infinity pool and the free parking.', highlights: ['Infinity pool'] };

function setup({ reviewRows = reviews, answers = [good] as unknown[] } = {}) {
  const prisma = {
    listing: {
      findUnique: vi.fn().mockResolvedValue({ title: 'Riad Dar Zitoun' }),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
    },
    review: {
      count: vi.fn().mockResolvedValue(reviewRows.length),
      findMany: vi.fn().mockResolvedValue(reviewRows),
      groupBy: vi.fn().mockResolvedValue([]),
    },
  };
  const json = vi.fn();
  for (const answer of answers) json.mockImplementationOnce(() => (answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)));
  const ollama = { json };
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const service = new ReviewSummaryService(prisma as unknown as PrismaService, ollama as unknown as OllamaService);
  return { service, prisma, ollama, warn };
}
const saved = (prisma: ReturnType<typeof setup>['prisma']) => prisma.listing.update.mock.calls.map(([arg]) => arg.data);

beforeEach(() => vi.stubEnv('OLLAMA_URL', 'http://ollama.test'));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('ReviewSummaryService.refresh', () => {
  it('saves the summary with the number of reviews it was written from', async () => {
    const { service, prisma, ollama } = setup();
    await service.refresh(25);
    expect(ollama.json).toHaveBeenCalledOnce();
    expect(saved(prisma)).toEqual([{ reviewSummary: good.summary, reviewSummaryHighlights: good.highlights, reviewSummaryCount: 2 }]);
  });

  it('tries once more, a little freer, when the first answer made things up', async () => {
    const { service, prisma, ollama } = setup({ answers: [madeUp, good] });
    await service.refresh(25);
    expect(ollama.json.mock.calls.map((call) => call[3])).toEqual([{ temperature: 0 }, { temperature: 0.6 }]);
    expect(saved(prisma)[0].reviewSummary).toBe(good.summary);
  });

  it('shows no summary rather than a wrong one after two bad answers', async () => {
    const { service, prisma, warn } = setup({ answers: [madeUp, madeUp] });
    await service.refresh(25);
    expect(saved(prisma)).toEqual([{ reviewSummary: null, reviewSummaryHighlights: [], reviewSummaryCount: 2 }]);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('clears the summary below 2 reviews, without asking the model', async () => {
    const { service, prisma, ollama } = setup({ reviewRows: [reviews[0]] });
    await service.refresh(25);
    expect(ollama.json).not.toHaveBeenCalled();
    expect(saved(prisma)).toEqual([{ reviewSummary: null, reviewSummaryHighlights: [], reviewSummaryCount: 1 }]);
  });

  it('keeps the current summary when the local AI is off', async () => {
    vi.stubEnv('OLLAMA_URL', '');
    const { service, prisma, ollama } = setup();
    await service.refresh(25);
    expect(ollama.json).not.toHaveBeenCalled();
    expect(prisma.listing.update).not.toHaveBeenCalled();
  });

  it('never throws, even when Ollama fails: the review that triggered it is already saved', async () => {
    const { service, prisma, warn } = setup({ answers: [new ServiceUnavailableException('down')] });
    await expect(service.refresh(25)).resolves.toBeUndefined();
    expect(prisma.listing.update).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledOnce();
  });

  it('does nothing for a listing that no longer exists', async () => {
    const { service, prisma } = setup();
    prisma.listing.findUnique.mockResolvedValue(null);
    await service.refresh(99);
    expect(prisma.listing.update).not.toHaveBeenCalled();
  });

  it('runs one refresh at a time per listing, so the newest reviews are saved last', async () => {
    const { service, ollama } = setup({ answers: [] });
    const order: string[] = [];
    ollama.json.mockImplementation(async () => {
      order.push('start');
      await new Promise((resolve) => setTimeout(resolve, 5));
      order.push('end');
      return good;
    });
    await Promise.all([service.refresh(25), service.refresh(25)]);
    expect(order).toEqual(['start', 'end', 'start', 'end']);
  });
});

describe('ReviewSummaryService.catchUp', () => {
  it('rewrites only the listings whose summary is missing or out of date', async () => {
    const { service, prisma } = setup();
    prisma.review.groupBy.mockResolvedValue([
      { listingId: 1, _count: { _all: 3 } }, // summary written from 3: up to date
      { listingId: 2, _count: { _all: 4 } }, // written from 2: a review was added since
    ]);
    prisma.listing.findMany.mockResolvedValue([
      { id: 1, reviewSummaryCount: 3 },
      { id: 2, reviewSummaryCount: 2 },
      { id: 3, reviewSummaryCount: 0 }, // no reviews, nothing written: up to date
    ]);
    const refresh = vi.spyOn(service, 'refresh').mockResolvedValue();
    await expect(service.catchUp()).resolves.toBe(1);
    expect(refresh.mock.calls).toEqual([[2]]);
  });

  it('starts on boot only when the local AI is on', () => {
    const on = setup();
    const catchUp = vi.spyOn(on.service, 'catchUp').mockResolvedValue(0);
    on.service.onApplicationBootstrap();
    expect(catchUp).toHaveBeenCalledOnce();

    vi.stubEnv('OLLAMA_URL', '');
    const off = setup();
    const offCatchUp = vi.spyOn(off.service, 'catchUp').mockResolvedValue(0);
    off.service.onApplicationBootstrap();
    expect(offCatchUp).not.toHaveBeenCalled();
  });
});
