import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';

/** How long a pass can wait before the socket connects with it. */
export const PASS_TTL_MS = 60 * 1000;
const PRUNE_AT = 1000;

/**
 * One-use passes for the live connection (socket.io). The website keeps the sign-in token in an
 * httpOnly cookie the browser can't read, so its server asks for a pass (POST /messages/live-pass,
 * signed in) and the browser connects with that. A pass carries the user and when their sign-in
 * expires: the connection is closed then. In memory, like SignInChallenges.
 */
@Injectable()
export class LivePasses {
  private readonly pending = new Map<string, { userId: number; signInEndsAt: number; expiresAt: number }>();
  /** Replaced in tests. */
  now = () => Date.now();

  create(userId: number, signInEndsAt: number): string {
    if (this.pending.size >= PRUNE_AT) this.forgetExpired();
    const pass = randomBytes(32).toString('base64url');
    this.pending.set(pass, { userId, signInEndsAt, expiresAt: this.now() + PASS_TTL_MS });
    return pass;
  }

  /** Uses the pass up: who it is for, or undefined (unknown, already used or expired). */
  spend(pass: unknown): { userId: number; signInEndsAt: number } | undefined {
    if (typeof pass !== 'string') return undefined;
    const found = this.pending.get(pass);
    this.pending.delete(pass);
    if (!found || found.expiresAt <= this.now()) return undefined;
    return { userId: found.userId, signInEndsAt: found.signInEndsAt };
  }

  private forgetExpired() {
    const now = this.now();
    for (const [pass, { expiresAt }] of this.pending) if (expiresAt <= now) this.pending.delete(pass);
  }
}
