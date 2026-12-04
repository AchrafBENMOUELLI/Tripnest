import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { OllamaService } from './ollama.service.js';
import { ReviewSummaryService } from './review-summary.service.js';
import { reviewCheckPrompt, reviewCheckSchema, reviewMessage, toVerdict } from './review-check.js';

/**
 * Has the local AI read each new review, in the background: the traveler never waits for it.
 * A flagged review is hidden (status FLAGGED) until an admin approves or deletes it.
 * With the AI off, reviews stay published and unchecked (checkedAt null), and are read at the next start.
 */
@Injectable()
export class ReviewCheckService implements OnApplicationBootstrap {
  private readonly logger = new Logger('ReviewCheck');

  constructor(
    private readonly prisma: PrismaService,
    private readonly ollama: OllamaService,
    private readonly summaries: ReviewSummaryService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.OLLAMA_URL) void this.catchUp();
  }

  /**
   * Reads one review. Resolves to true when it was held back. Never throws: callers don't wait for it.
   * ReviewsService refreshes "What guests say" afterwards, so a held review never makes it into the summary.
   */
  async check(reviewId: number): Promise<boolean> {
    try {
      return await this.read(reviewId);
    } catch (e) {
      this.logger.warn(`Review ${reviewId}: ${(e as Error).message}`);
      return false;
    }
  }

  /** Published reviews the AI hasn't read yet (it was off when they were written). */
  async catchUp(): Promise<number> {
    const unchecked = await this.prisma.review.findMany({
      where: { checkedAt: null, status: 'PUBLISHED' },
      select: { id: true, listingId: true },
      orderBy: { id: 'asc' },
    });
    // One at a time: the model runs on this machine.
    for (const { id, listingId } of unchecked) if (await this.check(id)) await this.summaries.refresh(listingId);
    if (unchecked.length) this.logger.log(`Checked ${unchecked.length} review(s) written while the AI was off`);
    return unchecked.length;
  }

  private async read(reviewId: number): Promise<boolean> {
    if (!process.env.OLLAMA_URL) return false;
    const review = await this.prisma.review.findUnique({ where: { id: reviewId } });
    if (!review || review.checkedAt || review.status !== 'PUBLISHED') return false;

    const answer = await this.ollama.json(reviewCheckPrompt, reviewMessage(review.rating, review.comment), reviewCheckSchema);
    const verdict = toVerdict(answer, review.comment);
    // updateMany + status: an admin's decision taken meanwhile isn't overwritten; a deleted review is a no-op.
    await this.prisma.review.updateMany({
      where: { id: reviewId, status: 'PUBLISHED', checkedAt: null },
      data: verdict.flagged
        ? { checkedAt: new Date(), status: 'FLAGGED', flagReason: verdict.reason }
        : { checkedAt: new Date() },
    });
    if (verdict.flagged) this.logger.log(`Review ${reviewId} held for an admin: ${verdict.reason}`);
    return verdict.flagged;
  }
}
