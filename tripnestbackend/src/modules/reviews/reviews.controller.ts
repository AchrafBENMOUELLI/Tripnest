import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import {
  createReviewSchema,
  reviewQuerySchema,
  type CreateReviewDto,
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
}
