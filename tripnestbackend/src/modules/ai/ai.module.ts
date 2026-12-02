import { Module } from '@nestjs/common';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { OllamaService } from './ollama.service.js';

/** Free, local AI features through Ollama (OLLAMA_URL). Nothing here calls a paid service. */
@Module({
  controllers: [AiController],
  providers: [AiService, OllamaService],
})
export class AiModule {}
