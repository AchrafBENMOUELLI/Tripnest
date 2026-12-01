import { z } from 'zod';

export const createCountrySchema = z.object({
  code: z.string().regex(/^[A-Za-z]{2}$/, 'ISO 3166-1 alpha-2, e.g. "TN"').transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(80),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase words separated by dashes'),
  currency: z.string().regex(/^[A-Za-z]{3}$/, 'ISO 4217, e.g. "TND"').transform((v) => v.toUpperCase()),
});
export type CreateCountryDto = z.infer<typeof createCountrySchema>;

export const updateCountrySchema = createCountrySchema.partial();
export type UpdateCountryDto = z.infer<typeof updateCountrySchema>;
