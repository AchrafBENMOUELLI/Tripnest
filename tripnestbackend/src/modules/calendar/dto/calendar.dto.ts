import { z } from 'zod';
import { dateSchema, today } from '../../../common/validation.js';

/** "2027-01": the month the calendar shows. */
export const calendarQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'month must look like 2027-01')
    .transform((m) => {
      const [year, month] = m.split('-').map(Number);
      return { from: new Date(Date.UTC(year, month - 1, 1)), to: new Date(Date.UTC(year, month, 1)) };
    }),
});
export type CalendarQueryDto = z.infer<typeof calendarQuerySchema>;

/** Closes days on a listing, first and last day included. */
export const createBlockSchema = z
  .object({
    startDate: dateSchema,
    endDate: dateSchema,
    reason: z.string().trim().max(200).optional(),
  })
  .refine((b) => b.endDate >= b.startDate, { message: 'endDate must be on or after startDate', path: ['endDate'] })
  .refine((b) => b.startDate >= today(), { message: 'startDate cannot be in the past', path: ['startDate'] });
export type CreateBlockDto = z.infer<typeof createBlockSchema>;
