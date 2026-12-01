import { z } from 'zod';

export const createDestinationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase words separated by dashes, e.g. "sidi-bou-said"'),
  region: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(2000),
  imageUrl: z.url().optional(),
  countryId: z.number().int().positive(),
});
export type CreateDestinationDto = z.infer<typeof createDestinationSchema>;

export const updateDestinationSchema = createDestinationSchema.partial();
export type UpdateDestinationDto = z.infer<typeof updateDestinationSchema>;

export const destinationQuerySchema = z.object({
  country: z.string().optional(), // country slug
});
export type DestinationQueryDto = z.infer<typeof destinationQuerySchema>;
