import { z } from 'zod';
import { dateSchema } from '../../../common/validation.js';

const listingFields = z.object({
  type: z.enum(['STAY', 'EXPERIENCE']),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(5000),
  price: z.number().positive().max(100_000), // in the country's currency: per night (stay) or per person (experience)
  maxGuests: z.number().int().min(1).max(100),
  durationHours: z.number().int().min(1).max(72),
  address: z.string().trim().max(200),
  imageUrls: z.array(z.url()).max(20),
  destinationId: z.number().int().positive(),
});

export const createListingSchema = listingFields
  .extend({
    maxGuests: listingFields.shape.maxGuests.default(2),
    durationHours: listingFields.shape.durationHours.optional(),
    address: listingFields.shape.address.optional(),
    imageUrls: listingFields.shape.imageUrls.default([]),
  })
  .refine((l) => l.type === 'EXPERIENCE' || l.durationHours === undefined, {
    message: 'durationHours is only for experiences',
    path: ['durationHours'],
  });
export type CreateListingDto = z.infer<typeof createListingSchema>;

// The type (stay / experience) can't change after creation.
export const updateListingSchema = listingFields
  .omit({ type: true })
  .extend({ isActive: z.boolean() })
  .partial();
export type UpdateListingDto = z.infer<typeof updateListingSchema>;

export const listingQuerySchema = z
  .object({
  type: z.enum(['STAY', 'EXPERIENCE']).optional(),
  country: z.string().optional(), // country slug
  destination: z.string().optional(), // destination slug
  q: z.string().trim().min(1).max(100).optional(), // text search: title, destination or country name
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  guests: z.coerce.number().int().positive().optional(),
  // Availability: stays free from checkIn to checkOut (one night if no checkOut),
  // experiences with room for `guests` (default 1) on the checkIn day.
  checkIn: dateSchema.optional(),
  checkOut: dateSchema.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
})
  .refine((q) => !q.checkOut || (q.checkIn !== undefined && q.checkOut > q.checkIn), {
    message: 'checkOut must be after checkIn',
    path: ['checkOut'],
  });
export type ListingQueryDto = z.infer<typeof listingQuerySchema>;
