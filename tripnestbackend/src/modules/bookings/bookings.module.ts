import { Module } from '@nestjs/common';
import { AutomationModule } from '../automation/automation.module.js';
import { MetricsModule } from '../../observability/metrics.module.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';

@Module({
  imports: [MetricsModule, AutomationModule],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
