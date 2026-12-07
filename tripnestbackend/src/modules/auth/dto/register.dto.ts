import { z } from 'zod';
import { langSchema } from './email-verification.dto.js';

export const registerSchema = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(128),
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  // Anyone can sign up as a traveler or a provider; admins are created by hand / seed.
  role: z.enum(['TRAVELER', 'PROVIDER']).default('TRAVELER'),
  // The website's language, for the confirmation email. Not stored.
  lang: langSchema,
});
export type RegisterDto = z.infer<typeof registerSchema>;
