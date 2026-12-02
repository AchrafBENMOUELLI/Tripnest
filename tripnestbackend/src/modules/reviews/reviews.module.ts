import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';

@Module({
  imports: [AiModule], // refreshes "What guests say" after each change
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
