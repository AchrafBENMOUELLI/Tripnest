import { z } from 'zod';

export const createReviewSchema = z.object({
  listingId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(2000),
});
export type CreateReviewDto = z.infer<typeof createReviewSchema>;

export const reviewQuerySchema = z.object({
  listingId: z.coerce.number().int().positive().optional(),
});
export type ReviewQueryDto = z.infer<typeof reviewQuerySchema>;

// The host's public answer under a review.
export const replySchema = z.object({
  reply: z.string().trim().min(2).max(1000),
});
export type ReplyDto = z.infer<typeof replySchema>;
