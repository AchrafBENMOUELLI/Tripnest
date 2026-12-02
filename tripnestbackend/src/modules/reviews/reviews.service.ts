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
import type { CreateReviewDto, ReviewQueryDto } from './dto/review.dto.js';

const reviewInclude = {
  user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
  listing: { select: { id: true, title: true } },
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
