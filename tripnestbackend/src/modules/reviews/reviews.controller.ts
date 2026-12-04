import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import {
  createReviewSchema,
  replySchema,
  reviewQuerySchema,
  type CreateReviewDto,
  type ReplyDto,
  type ReviewQueryDto,
} from './dto/review.dto.js';
import { ReviewsService } from './reviews.service.js';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  /** GET /reviews?listingId=3 (or every review, for the admin page) */
  @Public()
  @Get()
  findAll(@Query({ schema: reviewQuerySchema }) query: ReviewQueryDto) {
    return this.reviewsService.findAll(query);
  }

  /** The signed-in user's own reviews, held ones included. */
  @Get('mine')
  @Can.Anyone()
  findMine(@CurrentUser() user: User) {
    return this.reviewsService.findMine(user);
  }

  /** Reviews held by the review check, waiting for an admin. */
  @Get('flagged')
  @Can(RolesPolicy, 'admin')
  findFlagged() {
    return this.reviewsService.findFlagged();
  }

  /** An admin publishes a held review (DELETE /reviews/:id removes it instead). */
  @Put(':id/approve')
  @Can(RolesPolicy, 'admin')
  approve(@Param('id', { schema: idSchema }) id: number) {
    return this.reviewsService.approve(id);
  }

  /** Reviews on the host's own listings, to answer them. */
  @Get('received')
  @Can(RolesPolicy, 'provider')
  findReceived(@CurrentUser() user: User) {
    return this.reviewsService.findReceived(user);
  }

  @Post()
  @Can.Anyone()
  create(@CurrentUser() user: User, @Body({ schema: createReviewSchema }) body: CreateReviewDto) {
    return this.reviewsService.create(user, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can.Anyone() // author or admin, checked in the service
  remove(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.reviewsService.remove(user, id);
  }

  @Put(':id/reply')
  @Can(RolesPolicy, 'provider') // the listing's own host, checked in the service
  reply(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: replySchema }) body: ReplyDto,
  ) {
    return this.reviewsService.reply(user, id, body);
  }

  @Delete(':id/reply')
  @HttpCode(204)
  @Can(RolesPolicy, 'provider')
  removeReply(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.reviewsService.removeReply(user, id);
  }
}
