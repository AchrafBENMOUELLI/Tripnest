import { Module } from '@nestjs/common';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { OllamaService } from './ollama.service.js';
import { ReviewSummaryService } from './review-summary.service.js';

/** Free, local AI features through Ollama (OLLAMA_URL): search in plain words, "What guests say". Nothing here calls a paid service. */
@Module({
  controllers: [AiController],
  providers: [AiService, OllamaService, ReviewSummaryService],
  exports: [ReviewSummaryService],
})
export class AiModule {}
