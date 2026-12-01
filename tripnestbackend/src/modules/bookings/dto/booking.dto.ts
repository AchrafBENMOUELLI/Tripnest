import { z } from 'zod';
import { dateSchema, today } from '../../../common/validation.js';

export const createBookingSchema = z
  .object({
    listingId: z.number().int().positive(),
    startDate: dateSchema, // "YYYY-MM-DD"
    endDate: dateSchema.optional(), // required for stays (check-out day), ignored for experiences
    guests: z.number().int().min(1).max(100).default(1),
    tripId: z.number().int().positive().optional(), // attach to one of your trips
  })
  .refine((b) => b.startDate >= today(), { message: 'startDate cannot be in the past', path: ['startDate'] })
  .refine((b) => !b.endDate || b.endDate > b.startDate, {
    message: 'endDate must be after startDate',
    path: ['endDate'],
  });
export type CreateBookingDto = z.infer<typeof createBookingSchema>;

// Attach a booking to one of your trips, or detach it (null).
export const setBookingTripSchema = z.object({
  tripId: z.number().int().positive().nullable(),
});
export type SetBookingTripDto = z.infer<typeof setBookingTripSchema>;
