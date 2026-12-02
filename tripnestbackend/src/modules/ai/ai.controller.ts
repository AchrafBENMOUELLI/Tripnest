import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { z } from 'zod';
import { AiService } from './ai.service.js';

const aiSearchSchema = z.object({ query: z.string().trim().min(3).max(300) });

@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  /** Search in plain words: answers the listing filters to apply. 503 when the local AI (Ollama) is off. */
  @Post('search')
  @HttpCode(200) // reads, creates nothing
  @Public()
  search(@Body({ schema: aiSearchSchema }) body: z.infer<typeof aiSearchSchema>) {
    return this.ai.interpretSearch(body.query);
  }
}
