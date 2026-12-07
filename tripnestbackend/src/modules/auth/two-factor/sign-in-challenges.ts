import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';

/** How long the code screen waits after a right password. */
export const CHALLENGE_TTL_MS = 10 * 60 * 1000;
/** Above this many, expired challenges are cleared out (keeps the map small). */
const PRUNE_AT = 1000;

/**
 * Sign-ins waiting for their second step. A right password for an account with two-step sign-in
 * gives a challenge (a random token), not a session; the code is then sent with the challenge,
 * so the website never has to keep the password between the two screens.
 * A challenge alone signs nobody in: it only lets its holder try codes (5 wrong ones lock the
 * account's codes, MfaService). Kept in memory, like LoginAttempts: a restart asks for the
 * password again.
 */
@Injectable()
export class SignInChallenges {
  private readonly pending = new Map<string, { userId: number; expiresAt: number }>();
  /** Replaced in tests. */
  now = () => Date.now();

  create(userId: number): string {
    if (this.pending.size >= PRUNE_AT) this.forgetExpired();
    const token = randomBytes(32).toString('base64url');
    this.pending.set(token, { userId, expiresAt: this.now() + CHALLENGE_TTL_MS });
    return token;
  }

  /** The user waiting behind this challenge, or undefined (unknown, used or expired). */
  find(token: string): number | undefined {
    const found = this.pending.get(token);
    if (!found) return undefined;
    if (found.expiresAt <= this.now()) {
      this.pending.delete(token);
      return undefined;
    }
    return found.userId;
  }

  /** After the sign-in finished: the challenge can't be used again. */
  spend(token: string) {
    this.pending.delete(token);
  }

  private forgetExpired() {
    const now = this.now();
    for (const [token, { expiresAt }] of this.pending) if (expiresAt <= now) this.pending.delete(token);
  }
}
