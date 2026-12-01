import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
});
export type LoginDto = z.infer<typeof loginSchema>;
