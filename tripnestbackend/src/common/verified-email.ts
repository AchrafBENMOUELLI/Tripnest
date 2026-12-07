import { ForbiddenException } from '@nestjs/common';

export const UNVERIFIED_MESSAGE = 'Confirm your email first: open the link we sent you, or ask for a new one.';

/**
 * Booking and publishing a listing need a confirmed email (EmailVerificationService).
 * The user is loaded from the database on every request, so a link clicked a second ago counts.
 */
export function requireVerifiedEmail(user: { emailVerifiedAt: Date | null }) {
  if (!user.emailVerifiedAt) throw new ForbiddenException(UNVERIFIED_MESSAGE);
}
