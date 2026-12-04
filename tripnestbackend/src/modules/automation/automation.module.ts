import { Module } from '@nestjs/common';
import { MetricsModule } from '../../observability/metrics.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AutomationEventsService } from './automation-events.service.js';
import { AutomationKeyGuard } from './automation-key.guard.js';
import { AutomationController } from './automation.controller.js';
import { AutomationService } from './automation.service.js';

/**
 * The bridge with n8n: events out (AutomationEventsService, used by bookings) and
 * key-protected endpoints in (/automation/*). The workflows are in the repo's automation/ folder.
 */
@Module({
  imports: [MetricsModule, NotificationsModule],
  controllers: [AutomationController],
  providers: [AutomationService, AutomationEventsService, AutomationKeyGuard],
  exports: [AutomationEventsService],
})
export class AutomationModule {}
