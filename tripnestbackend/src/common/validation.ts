import { z } from 'zod';

/** Numeric id from a path parameter, e.g. @Param('id', { schema: idSchema }) */
export const idSchema = z.coerce.number().int().positive();

/** A calendar date "YYYY-MM-DD", turned into a Date at UTC midnight. */
export const dateSchema = z.iso.date().transform((d) => new Date(d));

/** UTC midnight today, to compare against dateSchema values. */
export function today(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export const DAY_MS = 24 * 60 * 60 * 1000;
