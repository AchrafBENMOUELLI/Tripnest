import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { AutomationEventsService } from '../automation/automation-events.service.js';
import type { User } from './auth.types.js';
import { EmailVerificationService, RESEND_EVERY_MS, TooSoonToResend, VERIFY_TTL_MS } from './email-verification.service.js';

const sha256 = (t: string) => createHash('sha256').update(t).digest('hex');
const NOW = Date.parse('2026-12-07T10:00:00Z');
const lina = { id: 7, email: 'lina@test.tn', emailVerifiedAt: null } as User;

function setup() {
  const tx = {
    emailVerification: { findUnique: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    user: { updateMany: vi.fn() },
  };
  const prisma = {
    emailVerification: { create: vi.fn(), findFirst: vi.fn().mockResolvedValue(null) },
    $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const events = { verifyEmail: vi.fn().mockResolvedValue(undefined) };
  const service = new EmailVerificationService(prisma as unknown as PrismaService, events as unknown as AutomationEventsService);
  service.now = () => NOW;
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  return { service, prisma, tx, events };
}

describe('EmailVerificationService.send', () => {
  it('stores only the hash of a 24-hour token and emails the link in the given language', async () => {
    const { service, prisma, events } = setup();
    await service.send(lina, 'ar');

    const { data } = prisma.emailVerification.create.mock.calls[0][0];
    const [userId, link, lang] = events.verifyEmail.mock.calls[0];
    const token = new URL(link).searchParams.get('token')!;
    expect(link).toMatch(/\/verify-email\?token=/);
    expect(data).toEqual({ tokenHash: sha256(token), userId: 7, expiresAt: new Date(NOW + VERIFY_TTL_MS) });
    expect(data.tokenHash).not.toBe(token);
    expect([userId, lang]).toEqual([7, 'ar']);
  });
});

describe('EmailVerificationService.resend', () => {
  it('sends a new link when the last one is over a minute old', async () => {
    const { service, prisma, events } = setup();
    prisma.emailVerification.findFirst.mockResolvedValue({ createdAt: new Date(NOW - RESEND_EVERY_MS - 1) });
    await expect(service.resend(lina, 'en')).resolves.toEqual({ message: 'A new link is on its way. Check your inbox.' });
    expect(events.verifyEmail).toHaveBeenCalledOnce();
  });

  it('refuses within a minute of the last link, saying how long to wait', async () => {
    const { service, prisma, events } = setup();
    prisma.emailVerification.findFirst.mockResolvedValue({ createdAt: new Date(NOW - 20_000) });
    const error = await service.resend(lina, 'en').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TooSoonToResend);
    expect((error as TooSoonToResend).retryAfter).toBe(40);
    expect((error as TooSoonToResend).getStatus()).toBe(429);
    expect(events.verifyEmail).not.toHaveBeenCalled();
  });

  it('refuses once the email is confirmed', async () => {
    const { service, prisma } = setup();
    await expect(service.resend({ ...lina, emailVerifiedAt: new Date() }, 'en')).rejects.toThrow(
      new ConflictException('Your email is already confirmed.'),
    );
    expect(prisma.emailVerification.create).not.toHaveBeenCalled();
  });
});

describe('EmailVerificationService.verify', () => {
  const invalid = new BadRequestException('This confirmation link is invalid or has expired. Ask for a new one.');
  const link = { id: 1, userId: 7, usedAt: null, expiresAt: new Date(NOW + 1000) };

  it('confirms the email of the link owner and spends the link', async () => {
    const { service, tx } = setup();
    tx.emailVerification.findUnique.mockResolvedValue(link);
    await expect(service.verify('token-from-the-email')).resolves.toEqual({ message: 'Your email is confirmed.' });
    expect(tx.emailVerification.findUnique).toHaveBeenCalledWith({ where: { tokenHash: sha256('token-from-the-email') } });
    expect(tx.emailVerification.updateMany).toHaveBeenCalledWith({ where: { id: 1, usedAt: null }, data: { usedAt: new Date(NOW) } });
    // Only an unconfirmed account changes: confirming twice keeps the first date.
    expect(tx.user.updateMany).toHaveBeenCalledWith({ where: { id: 7, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date(NOW) } });
  });

  it.each([
    ['unknown', null],
    ['already used', { ...link, usedAt: new Date(NOW - 5000) }],
    ['expired', { ...link, expiresAt: new Date(NOW - 1) }],
  ])('refuses an %s link', async (_, found) => {
    const { service, tx } = setup();
    tx.emailVerification.findUnique.mockResolvedValue(found);
    await expect(service.verify('some-token-of-the-right-size')).rejects.toThrow(invalid);
    expect(tx.user.updateMany).not.toHaveBeenCalled();
  });

  it('lets only one of two simultaneous clicks through', async () => {
    const { service, tx } = setup();
    tx.emailVerification.findUnique.mockResolvedValue(link);
    tx.emailVerification.updateMany.mockResolvedValue({ count: 0 }); // the other request spent it first
    await expect(service.verify('token-from-the-email')).rejects.toThrow(invalid);
    expect(tx.user.updateMany).not.toHaveBeenCalled();
  });
});
