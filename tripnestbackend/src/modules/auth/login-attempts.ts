import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

/**
 * Sign-in limits against password guessing. Failed sign-ins are counted per email and per address:
 *   - 5 failures on one email (known or not, so the limit can't reveal which emails exist) lock it for a minute;
 *   - 20 failures from one address (trying many emails) lock that address for a minute.
 * During a lock even the right password is refused. A lock that ends gives a fresh count; a successful
 * sign-in clears its email's count. Counts older than 15 minutes are forgotten.
 *
 * Kept in memory: enough for one API process (a restart clears it). Several API servers would need a
 * shared store (Redis, the database) instead.
 */
export const LIMITS = {
  email: { max: 5, windowMs: 15 * 60_000, lockMs: 60_000 },
  address: { max: 20, windowMs: 15 * 60_000, lockMs: 60_000 },
} as const;

type Kind = keyof typeof LIMITS;
interface Entry {
  failures: number;
  since: number; // first failure counted
  lockedUntil: number; // 0 = not locked
}

/** 429 with how long to wait; the controller copies `retryAfter` into the Retry-After header. */
export class TooManySignIns extends HttpException {
  constructor(readonly retryAfter: number) {
    super(
      { statusCode: 429, message: `Too many failed sign-ins. Try again in ${retryAfter} seconds.`, retryAfter },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

@Injectable()
export class LoginAttempts {
  private readonly entries = new Map<string, Entry>();
  /** The clock: tests replace it. */
  now = () => Date.now();

  /** Throws TooManySignIns while the email or the address is locked. */
  check(email: string, address: string) {
    const until = Math.max(this.lockedUntil('email', email), this.lockedUntil('address', address));
    const left = until - this.now();
    if (left > 0) throw new TooManySignIns(Math.ceil(left / 1000));
  }

  failed(email: string, address: string) {
    this.count('email', email);
    this.count('address', address);
  }

  succeeded(email: string) {
    this.entries.delete(key('email', email));
  }

  private lockedUntil(kind: Kind, id: string) {
    return this.entries.get(key(kind, id))?.lockedUntil ?? 0;
  }

  private count(kind: Kind, id: string) {
    const now = this.now();
    const limit = LIMITS[kind];
    this.forgetOld(now);
    const k = key(kind, id);
    let entry = this.entries.get(k);
    // A finished lock or an old count starts over.
    if (!entry || (entry.lockedUntil && entry.lockedUntil <= now) || now - entry.since > limit.windowMs) {
      entry = { failures: 0, since: now, lockedUntil: 0 };
      this.entries.set(k, entry);
    }
    entry.failures += 1;
    if (entry.failures >= limit.max) entry.lockedUntil = now + limit.lockMs;
  }

  /** Keeps memory bounded: drops counts that can no longer lock anything. */
  private forgetOld(now: number) {
    if (this.entries.size < 1000) return;
    for (const [k, e] of this.entries) {
      const window = LIMITS[k.startsWith('email:') ? 'email' : 'address'].windowMs;
      if (e.lockedUntil <= now && now - e.since > window) this.entries.delete(k);
    }
  }

  /** For tests and monitoring. */
  get size() {
    return this.entries.size;
  }
}

/** Emails are counted case-insensitively: "Sami@x.tn" and "sami@x.tn" are one account. */
const key = (kind: Kind, id: string) => `${kind}:${kind === 'email' ? id.trim().toLowerCase() : id}`;
