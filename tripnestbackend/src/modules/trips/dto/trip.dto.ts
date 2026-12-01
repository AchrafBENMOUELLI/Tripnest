import { z } from 'zod';
import { dateSchema } from '../../../common/validation.js';

const tripFields = z.object({
  title: z.string().trim().min(2).max(120),
  startDate: dateSchema,
  endDate: dateSchema,
  notes: z.string().trim().max(5000),
  destinationIds: z.array(z.number().int().positive()).max(30),
});

const datesInOrder = (t: { startDate?: Date; endDate?: Date }) =>
  !t.startDate || !t.endDate || t.endDate >= t.startDate;
const datesMessage = { message: 'endDate must be on or after startDate', path: ['endDate'] };

export const createTripSchema = tripFields
  .extend({ notes: tripFields.shape.notes.optional(), destinationIds: tripFields.shape.destinationIds.default([]) })
  .refine(datesInOrder, datesMessage);
export type CreateTripDto = z.infer<typeof createTripSchema>;

export const updateTripSchema = tripFields.partial().refine(datesInOrder, datesMessage);
export type UpdateTripDto = z.infer<typeof updateTripSchema>;
