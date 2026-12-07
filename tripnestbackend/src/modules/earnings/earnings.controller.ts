import { Controller, Get, Header, Query, Res } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { Response } from 'express';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import type { User } from '../auth/auth.types.js';
import { EarningsService } from './earnings.service.js';
import {
  earningsExportSchema,
  earningsQuerySchema,
  type EarningsExportDto,
  type EarningsQueryDto,
} from './dto/earnings.dto.js';

/** The host's earnings page and its CSV: their own listings only. */
@Controller('earnings')
@Can(RolesPolicy, 'provider')
export class EarningsController {
  constructor(private readonly earnings: EarningsService) {}

  /** GET /earnings?year=2026 */
  @Get()
  summary(@CurrentUser() user: User, @Query({ schema: earningsQuerySchema }) query: EarningsQueryDto) {
    return this.earnings.earnings(user, query.year);
  }

  /** GET /earnings/export?year=2026&lang=fr: one line per booking with money moving that year. */
  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async export(
    @CurrentUser() user: User,
    @Query({ schema: earningsExportSchema }) query: EarningsExportDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Content-Disposition', `attachment; filename="tripnest-earnings-${query.year}.csv"`);
    return this.earnings.csv(user, query.year, query.lang);
  }
}
