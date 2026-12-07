import { z } from 'zod';

/** The website's languages: the confirmation email is written in the one the visitor uses. */
export const langSchema = z.enum(['en', 'fr', 'ar']).default('en');
export type Lang = z.infer<typeof langSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().min(20).max(200),
});
export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;

export const resendVerificationSchema = z.object({
  lang: langSchema,
});
export type ResendVerificationDto = z.infer<typeof resendVerificationSchema>;
