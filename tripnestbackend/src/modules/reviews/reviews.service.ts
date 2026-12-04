import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { isPrismaError } from '../../common/prisma-errors.js';
import { ReviewSummaryService } from '../ai/review-summary.service.js';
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
  ) {}

  findAll(query: ReviewQueryDto) {
    return this.prisma.review.findMany({
      where: { listingId: query.listingId },
      include: reviewInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Only travelers with a confirmed booking on the listing can review it, once. */
  async create(user: User, dto: CreateReviewDto) {
    const booked = await this.prisma.booking.count({
      where: { userId: user.id, listingId: dto.listingId, status: 'CONFIRMED' },
    });
    if (booked === 0) throw new ForbiddenException('You can only review listings you have booked');
    try {
      const review = await this.prisma.review.create({ data: { ...dto, userId: user.id }, include: reviewInclude });
      void this.summaries.refresh(dto.listingId); // in the background
      return review;
    } catch (e) {
      if (isPrismaError(e, 'P2002')) throw new ConflictException('You already reviewed this listing');
      throw e;
    }
  }

  /** Reviews on the host's listings, newest first, unanswered ones first (admins: every review). */
  findReceived(user: User) {
    return this.prisma.review.findMany({
      where: user.role === 'ADMIN' ? {} : { listing: { providerId: user.id } },
      include: reviewInclude,
      orderBy: [{ repliedAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
    });
  }

  /** The listing's host (or an admin) answers a review publicly. Answering again replaces the reply. */
  async reply(user: User, id: number, dto: ReplyDto) {
    await this.findAnswerable(user, id);
    return this.prisma.review.update({
      where: { id },
      data: { reply: dto.reply, repliedAt: new Date() },
      include: reviewInclude,
    });
  }

  async removeReply(user: User, id: number) {
    await this.findAnswerable(user, id);
    await this.prisma.review.update({ where: { id }, data: { reply: null, repliedAt: null } });
  }

  private async findAnswerable(user: User, id: number) {
    const review = await this.prisma.review.findUnique({ where: { id }, include: { listing: { select: { providerId: true } } } });
    if (!review) throw new NotFoundException('Review not found');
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
