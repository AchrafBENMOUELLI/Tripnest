import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import { CalendarService } from './calendar.service.js';
import {
  calendarQuerySchema,
  createBlockSchema,
  type CalendarQueryDto,
  type CreateBlockDto,
} from './dto/calendar.dto.js';

/** /listings/:id/calendar and /listings/:id/blocks: the host's own listings only (checked in the service). */
@Controller('listings/:id')
@Can(RolesPolicy, 'provider')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  /** GET /listings/3/calendar?month=2027-01 */
  @Get('calendar')
  month(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Query({ schema: calendarQuerySchema }) query: CalendarQueryDto,
  ) {
    return this.calendar.month(user, id, query);
  }

  @Post('blocks')
  block(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: createBlockSchema }) body: CreateBlockDto,
  ) {
    return this.calendar.block(user, id, body);
  }

  @Delete('blocks/:blockId')
  @HttpCode(204)
  unblock(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Param('blockId', { schema: idSchema }) blockId: number,
  ) {
    return this.calendar.unblock(user, id, blockId);
  }
}
