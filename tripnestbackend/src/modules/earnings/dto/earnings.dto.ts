import { z } from 'zod';
import { langSchema } from '../../auth/dto/email-verification.dto.js';

/** ?year=2026 (default: this year, UTC). */
const yearSchema = z.coerce
  .number()
  .int()
  .min(2000)
  .max(2100)
  .default(() => new Date().getUTCFullYear());

export const earningsQuerySchema = z.object({ year: yearSchema });
export type EarningsQueryDto = z.infer<typeof earningsQuerySchema>;

/** ?year=2026&lang=fr: the CSV's column names and number format follow the website's language. */
export const earningsExportSchema = z.object({ year: yearSchema, lang: langSchema });
export type EarningsExportDto = z.infer<typeof earningsExportSchema>;
