import { z } from 'zod';
import { dateSchema, today } from '../../../common/validation.js';

/** A point on the map needs both numbers (or, when updating, neither: the other one is left as it is). */
const bothOrNeither = (l: { latitude?: number | null; longitude?: number | null }) =>
  (l.latitude === undefined) === (l.longitude === undefined) && (l.latitude === null) === (l.longitude === null);
const coordinatesMessage = { message: 'Send latitude and longitude together', path: ['longitude'] };

const listingFields = z.object({
  type: z.enum(['STAY', 'EXPERIENCE']),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(5000),
  price: z.number().positive().max(100_000), // in the country's currency: per night (stay) or per person (experience)
  // Stays only: Friday and Saturday nights. null = the normal price (clears it, on update).
  weekendPrice: z.number().positive().max(100_000).nullable(),
  maxGuests: z.number().int().min(1).max(100),
  // What a traveler gets back when they cancel (bookings/refunds.ts).
  cancellationPolicy: z.enum(['FLEXIBLE', 'MODERATE', 'STRICT']),
  durationHours: z.number().int().min(1).max(72),
  address: z.string().trim().max(200),
  // Where it is on the map. null clears it (updates).
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  imageUrls: z.array(z.url()).max(20),
  destinationId: z.number().int().positive(),
});

export const createListingSchema = listingFields
  .extend({
    maxGuests: listingFields.shape.maxGuests.default(2),
    durationHours: listingFields.shape.durationHours.optional(),
    weekendPrice: listingFields.shape.weekendPrice.optional(),
    cancellationPolicy: listingFields.shape.cancellationPolicy.default('FLEXIBLE'),
    address: listingFields.shape.address.optional(),
    latitude: listingFields.shape.latitude.optional(),
    longitude: listingFields.shape.longitude.optional(),
    imageUrls: listingFields.shape.imageUrls.default([]),
  })
  .refine((l) => l.type === 'EXPERIENCE' || l.durationHours === undefined, {
    message: 'durationHours is only for experiences',
    path: ['durationHours'],
  })
  .refine((l) => l.type === 'STAY' || l.weekendPrice == null, {
    message: 'weekendPrice is only for stays',
    path: ['weekendPrice'],
  })
  .refine(bothOrNeither, coordinatesMessage);
export type CreateListingDto = z.infer<typeof createListingSchema>;

// The type (stay / experience) can't change after creation.
export const updateListingSchema = listingFields
  .omit({ type: true })
  .extend({ isActive: z.boolean() })
  .partial()
  .refine(bothOrNeither, coordinatesMessage);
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

/** A season: a price per night from its first to its last night (both included). Stays only. */
export const createSeasonSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    startDate: dateSchema, // first night
    endDate: dateSchema, // last night
    price: z.number().positive().max(100_000),
  })
  .refine((s) => s.endDate >= s.startDate, { message: 'endDate must be on or after startDate', path: ['endDate'] })
  .refine((s) => s.endDate >= today(), { message: 'This season is already over', path: ['endDate'] });
export type CreateSeasonDto = z.infer<typeof createSeasonSchema>;

/** GET /listings/:id/quote?checkIn=2027-07-01&checkOut=2027-07-05: the price of a stay, night by night. */
export const quoteQuerySchema = z
  .object({ checkIn: dateSchema, checkOut: dateSchema })
  .refine((q) => q.checkOut > q.checkIn, { message: 'checkOut must be after checkIn', path: ['checkOut'] })
  .refine((q) => !(+q.checkOut - +q.checkIn > 365 * 86_400_000), {
    message: 'A stay can last at most 365 nights',
    path: ['checkOut'],
  });
export type QuoteQueryDto = z.infer<typeof quoteQuerySchema>;
