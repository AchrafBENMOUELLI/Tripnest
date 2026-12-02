import { Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { z } from 'zod';
import { dateSchema, idSchema } from '../../common/validation.js';
import { AutomationKeyGuard } from './automation-key.guard.js';
import { AutomationService } from './automation.service.js';

/**
 * Called by n8n (automation/n8n/workflows), not by the website.
 * @Public() skips the sign-in guard; AutomationKeyGuard asks for the automation key instead.
 */
@Controller('automation')
@Public()
@UseGuards(AutomationKeyGuard)
export class AutomationController {
  constructor(private readonly automation: AutomationService) {}

  @Get('unpaid-bookings')
  unpaidBookings() {
    return this.automation.unpaidBookings();
  }

  @Post('bookings/:id/reminder-sent')
  @HttpCode(200)
  markReminderSent(@Param('id', { schema: idSchema }) id: number) {
    return this.automation.markReminderSent(id);
  }

  @Post('bookings/:id/expire')
  @HttpCode(200)
  expire(@Param('id', { schema: idSchema }) id: number) {
    return this.automation.expire(id);
  }

  /** ?date=YYYY-MM-DD, yesterday when left out. */
  @Get('daily-report')
  dailyReport(@Query('date', { schema: dateSchema.optional() }) date: z.infer<typeof dateSchema> | undefined) {
    return this.automation.dailyReport(date);
  }
}
