import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    firstName: z.string().trim().min(1).max(50),
    lastName: z.string().trim().min(1).max(50),
    phone: z.string().trim().max(30).nullable(), // null clears it
    avatarUrl: z.url().nullable(),
  })
  .partial();
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

export const updateRoleSchema = z.object({
  role: z.enum(['TRAVELER', 'PROVIDER', 'ADMIN']),
});
export type UpdateRoleDto = z.infer<typeof updateRoleSchema>;
