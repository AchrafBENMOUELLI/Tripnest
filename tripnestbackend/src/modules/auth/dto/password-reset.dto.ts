import { z } from 'zod';

export const forgotPasswordSchema = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
});
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(8).max(128),
});
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
