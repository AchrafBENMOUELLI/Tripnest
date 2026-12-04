import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { isPrismaError } from '../../common/prisma-errors.js';
import { ReviewCheckService } from '../ai/review-check.service.js';
import { linkReason } from '../ai/review-check.js';
import { ReviewSummaryService } from '../ai/review-summary.service.js';
import { AutomationEventsService } from '../automation/automation-events.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import type { CreateReviewDto, ReplyDto, ReviewQueryDto } from './dto/review.dto.js';

const reviewInclude = {
  user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
  listing: { select: { id: true, title: true, providerId: true } },
} satisfies Prisma.ReviewInclude;

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly summaries: ReviewSummaryService,
    private readonly checks: ReviewCheckService,
    private readonly events: AutomationEventsService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Published reviews only: held ones are on the admin page (findFlagged) and with their author (findMine). */
  findAll(query: ReviewQueryDto) {
    return this.prisma.review.findMany({
      where: { listingId: query.listingId, status: 'PUBLISHED' },
      include: reviewInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Only travelers with a confirmed booking on the listing can review it, once.
   * A review with a link is held at once; the local AI reads the others in the background
   * (status FLAGGED in the answer: the review waits for an admin).
   */
  async create(user: User, dto: CreateReviewDto) {
    const booked = await this.prisma.booking.count({
      where: { userId: user.id, listingId: dto.listingId, status: 'CONFIRMED' },
    });
    if (booked === 0) throw new ForbiddenException('You can only review listings you have booked');
    try {
      const flagReason = linkReason(dto.comment);
      const review = await this.prisma.review.create({
        data: { ...dto, userId: user.id, ...(flagReason && { status: 'FLAGGED', flagReason }) },
        include: reviewInclude,
      });
      // In the background, in this order: a review the AI holds never reaches "What guests say".
      // The host is told once it's public; the admins when it's held.
      if (flagReason) void this.notifications.reviewHeld(review.id);
      else
        void this.checks.check(review.id).then(async (held) => {
          await (held ? this.notifications.reviewHeld(review.id) : this.notifications.reviewPublished(review.id));
          await this.summaries.refresh(dto.listingId);
        });
      return review;
    } catch (e) {
      if (isPrismaError(e, 'P2002')) throw new ConflictException('You already reviewed this listing');
      throw e;
    }
  }

  /** The user's own reviews, held ones included: the bookings page shows which are waiting for a check. */
  findMine(user: User) {
    return this.prisma.review.findMany({ where: { userId: user.id }, include: reviewInclude, orderBy: { createdAt: 'desc' } });
  }

  /** Reviews held by the review check, oldest first (admin). */
  findFlagged() {
    return this.prisma.review.findMany({ where: { status: 'FLAGGED' }, include: reviewInclude, orderBy: { createdAt: 'asc' } });
  }

  /** An admin publishes a held review. It isn't checked again. */
  async approve(id: number) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');
    const approved = await this.prisma.review.update({
      where: { id },
      data: { status: 'PUBLISHED', flagReason: null, checkedAt: review.checkedAt ?? new Date() },
      include: reviewInclude,
    });
    void this.summaries.refresh(review.listingId);
    void this.notifications.reviewPublished(id);
    return approved;
  }

  /** Published reviews on the host's listings, newest first, unanswered ones first (admins: every review). */
  findReceived(user: User) {
    return this.prisma.review.findMany({
      where: { status: 'PUBLISHED', ...(user.role === 'ADMIN' ? {} : { listing: { providerId: user.id } }) },
      include: reviewInclude,
      orderBy: [{ repliedAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
    });
  }

  /**
   * The listing's host (or an admin) answers a review publicly. Answering again replaces the reply.
   * The first answer emails the review's author (through n8n); edits don't.
   */
  async reply(user: User, id: number, dto: ReplyDto) {
    const review = await this.findAnswerable(user, id);
    const answered = await this.prisma.review.update({
      where: { id },
      data: { reply: dto.reply, repliedAt: new Date() },
      include: reviewInclude,
    });
    if (review.reply === null) {
      void this.events.reviewReplied(id);
      void this.notifications.reviewReplied(id);
    }
    return answered;
  }

  async removeReply(user: User, id: number) {
    await this.findAnswerable(user, id);
    await this.prisma.review.update({ where: { id }, data: { reply: null, repliedAt: null } });
  }

  private async findAnswerable(user: User, id: number) {
    const review = await this.prisma.review.findUnique({ where: { id }, include: { listing: { select: { providerId: true } } } });
    // A held review isn't on the host's page: it can't be answered until it's published.
    if (!review || review.status !== 'PUBLISHED') throw new NotFoundException('Review not found');
    if (user.role !== 'ADMIN' && review.listing.providerId !== user.id) {
      throw new ForbiddenException('Only the host of this listing can answer its reviews');
    }
    return review;
  }

  /** The author or an admin can delete a review. */
  async remove(user: User, id: number) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');
    if (user.role !== 'ADMIN' && review.userId !== user.id) {
      throw new ForbiddenException('You can only delete your own reviews');
    }
    await this.prisma.review.delete({ where: { id } });
    void this.summaries.refresh(review.listingId);
  }
}
