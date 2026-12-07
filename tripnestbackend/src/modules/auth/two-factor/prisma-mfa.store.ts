import { Injectable } from '@nestjs/common';
import { AuthenticationStorage, type MfaStore, type TotpRecord } from '@nestjs/authentication';
import { PrismaService } from '../../../prisma/prisma.service.js';

/**
 * Where MfaService keeps each user's authenticator, recovery codes and wrong codes: PostgreSQL,
 * so two-step sign-in survives a restart. Registered with the package from the constructor.
 *
 * The writes that stop a code from working twice, or a burst of guesses from outrunning the
 * lockout, are single conditional statements, never a read then a write: saveTotp (an upsert
 * that never lowers lastUsedStep), claimTotpStep, consumeRecoveryCode and recordMfaFailure.
 * test/mfa-store.e2e-spec.ts runs the package's own contract tests on it, with parallel calls.
 */
@Injectable()
export class PrismaMfaStore implements MfaStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ mfa: this });
  }

  async getTotp(userId: string): Promise<TotpRecord | undefined> {
    const row = await this.prisma.mfaAuthenticator.findUnique({ where: { userId } });
    if (!row) return undefined;
    // The package wants missing optional fields absent, not null.
    return {
      secret: row.secret,
      confirmed: row.confirmed,
      ...(row.pendingSecret !== null && { pendingSecret: row.pendingSecret }),
      ...(row.lastUsedStep !== null && { lastUsedStep: row.lastUsedStep }),
    };
  }

  async saveTotp(userId: string, record: TotpRecord | null): Promise<void> {
    if (record === null) {
      await this.prisma.mfaAuthenticator.deleteMany({ where: { userId } });
      return;
    }
    // One upsert; GREATEST keeps the larger step (it ignores NULL), so a record read before a
    // claimTotpStep() can't reopen the step that call claimed.
    await this.prisma.$executeRaw`
      INSERT INTO "MfaAuthenticator" ("userId", "secret", "confirmed", "pendingSecret", "lastUsedStep", "updatedAt")
      VALUES (${userId}, ${record.secret}, ${record.confirmed}, ${record.pendingSecret ?? null}, ${record.lastUsedStep ?? null}, now())
      ON CONFLICT ("userId") DO UPDATE SET
        "secret" = EXCLUDED."secret",
        "confirmed" = EXCLUDED."confirmed",
        "pendingSecret" = EXCLUDED."pendingSecret",
        "lastUsedStep" = GREATEST("MfaAuthenticator"."lastUsedStep", EXCLUDED."lastUsedStep"),
        "updatedAt" = now()`;
  }

  async claimTotpStep(userId: string, step: number): Promise<boolean> {
    // PostgreSQL re-checks the WHERE after waiting for a concurrent update: one caller wins.
    const { count } = await this.prisma.mfaAuthenticator.updateMany({
      where: { userId, OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }] },
      data: { lastUsedStep: step },
    });
    return count === 1;
  }

  async saveRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.createMany({ data: hashes.map((hash) => ({ userId, hash })) }),
    ]);
  }

  async consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
    const { count } = await this.prisma.mfaRecoveryCode.deleteMany({ where: { userId, hash } });
    return count === 1;
  }

  countRecoveryCodes(userId: string): Promise<number> {
    return this.prisma.mfaRecoveryCode.count({ where: { userId } });
  }

  async recordMfaFailure(userId: string, windowMs: number, now: number): Promise<number> {
    // Record first, count second: parallel guesses each see every one recorded before them.
    await this.prisma.mfaFailure.create({ data: { userId, at: BigInt(now) } });
    return this.countMfaFailures(userId, windowMs, now);
  }

  countMfaFailures(userId: string, windowMs: number, now: number): Promise<number> {
    return this.prisma.mfaFailure.count({ where: { userId, at: { gt: BigInt(now - windowMs) } } });
  }

  async clearMfaFailures(userId: string): Promise<void> {
    await this.prisma.mfaFailure.deleteMany({ where: { userId } });
  }

  /** Everything of one user (account deleted, or an admin turned two-step sign-in off). */
  async forget(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.mfaAuthenticator.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.mfaFailure.deleteMany({ where: { userId } }),
    ]);
  }
}
