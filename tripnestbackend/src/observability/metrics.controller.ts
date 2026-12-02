import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { MetricsService } from './metrics.service.js';

@Controller('metrics')
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  /** Prometheus' text format. Public: Prometheus scrapes it without signing in (local setup). */
  @Public()
  @Get()
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  scrape() {
    return this.metrics.registry.metrics();
  }
}
