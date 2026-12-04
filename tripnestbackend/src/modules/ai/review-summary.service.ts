import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { OllamaService } from './ollama.service.js';
import {
  MAX_REVIEWS,
  MIN_REVIEWS,
  reviewsMessage,
  reviewSummaryPrompt,
  reviewSummarySchema,
  toReviewSummary,
} from './review-summary.js';

/**
 * Keeps each listing's "What guests say" up to date, in the background: nobody waits for the AI.
 * - after a review is added or deleted (ReviewsService calls refresh());
 * - when the API starts, for listings whose summary is missing or out of date (catchUp()).
 * With the local AI off, summaries are left as they are and caught up at the next start.
 */
@Injectable()
export class ReviewSummaryService implements OnApplicationBootstrap {
  private readonly logger = new Logger('ReviewSummary');
  /** One refresh at a time per listing: two quick reviews can't save an older summary last. */
  private readonly running = new Map<number, Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly ollama: OllamaService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.OLLAMA_URL) void this.catchUp();
  }

  /** Rewrites the listing's summary from its reviews. Never throws: callers don't wait for it. */
  refresh(listingId: number): Promise<void> {
    const previous = this.running.get(listingId) ?? Promise.resolve();
    const next = previous.then(() => this.write(listingId)).catch((e: Error) => this.logger.warn(`Listing ${listingId}: ${e.message}`));
    this.running.set(listingId, next);
    void next.finally(() => this.running.get(listingId) === next && this.running.delete(listingId));
    return next;
  }

  /** Listings whose summary was written from another number of reviews than they have now. */
  async catchUp(): Promise<number> {
    const counts = await this.prisma.review.groupBy({ by: ['listingId'], where: { status: 'PUBLISHED' }, _count: { _all: true } });
    const reviewCount = new Map(counts.map((c) => [c.listingId, c._count._all]));
    const listings = await this.prisma.listing.findMany({ select: { id: true, reviewSummaryCount: true } });
    const stale = listings.filter((l) => (reviewCount.get(l.id) ?? 0) !== l.reviewSummaryCount);
    if (stale.length === 0) return 0;
    this.logger.log(`Writing "What guests say" for ${stale.length} listing(s) in the background`);
    for (const l of stale) await this.refresh(l.id); // one at a time: the model runs on this machine
    this.logger.log('Review summaries are up to date');
    return stale.length;
  }

  private async write(listingId: number) {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, select: { title: true } });
    if (!listing) return;
    const total = await this.prisma.review.count({ where: { listingId, status: 'PUBLISHED' } }); // held reviews stay out
    if (total < MIN_REVIEWS) {
      await this.save(listingId, null, [], total);
      return;
    }
    if (!process.env.OLLAMA_URL) return; // AI off: keep the current summary, catch up later

    const reviews = await this.prisma.review.findMany({
      where: { listingId, status: 'PUBLISHED' },
      select: { rating: true, comment: true },
      orderBy: { createdAt: 'desc' },
      take: MAX_REVIEWS,
    });
    // A second, slightly freer try when the first answer is unusable or made things up.
    for (const temperature of [0, 0.6]) {
      const answer = await this.ollama.json(reviewSummaryPrompt, reviewsMessage(listing.title, reviews), reviewSummarySchema, { temperature });
      const result = toReviewSummary(answer, reviews);
      if (result) {
        await this.save(listingId, result.summary, result.highlights, total);
        return;
      }
    }
    // No summary beats a wrong one. Recorded as done, so it's retried at the next review, not at every start.
    this.logger.warn(`Listing ${listingId}: no reliable summary from the model, none shown`);
    await this.save(listingId, null, [], total);
  }

  private save(id: number, reviewSummary: string | null, reviewSummaryHighlights: string[], reviewSummaryCount: number) {
    return this.prisma.listing.update({ where: { id }, data: { reviewSummary, reviewSummaryHighlights, reviewSummaryCount } });
  }
}
