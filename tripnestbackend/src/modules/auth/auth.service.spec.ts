import { createHash } from 'node:crypto';
import { BadRequestException, Logger, UnauthorizedException } from '@nestjs/common';
import type { PasswordHasher, TokenService } from '@nestjs/authentication';
import type { MetricsService } from '../../observability/metrics.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import { LoginAttempts } from './login-attempts.js';
import type { EmailVerificationService } from './email-verification.service.js';
import type { TwoFactorService } from './two-factor/two-factor.service.js';

const sha256 = (t: string) => createHash('sha256').update(t).digest('hex');
const sami = { id: 3, email: 'sami@test.tn', role: 'TRAVELER' };

const ip = '203.0.113.7';

function setup() {
  const attempts = new LoginAttempts();
  const users = { findCredentials: vi.fn(), create: vi.fn() };
  const hasher = { verify: vi.fn(), hash: vi.fn().mockResolvedValue('new-hash') };
  const tokens = { issue: vi.fn().mockResolvedValue({ accessToken: 'jwt', expiresIn: 86400 }) };
  const metrics = { logins: { inc: vi.fn() } };
  const verification = { send: vi.fn() };
  const twoFactor = {
    isOn: vi.fn().mockResolvedValue(false),
    startSignIn: vi.fn((userId: number) => ({ twoFactorRequired: true, challenge: `challenge-for-${userId}` })),
  };
  const tx = {
    passwordReset: { findUnique: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    user: { update: vi.fn() },
  };
  const prisma = {
    passwordReset: { create: vi.fn() },
    $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    users as unknown as UsersService,
    hasher as unknown as PasswordHasher,
    tokens as unknown as TokenService,
    metrics as unknown as MetricsService,
    attempts,
    twoFactor as unknown as TwoFactorService,
    verification as unknown as EmailVerificationService,
  );
  return { service, users, hasher, tokens, prisma, tx, metrics, attempts, twoFactor, verification };
}

describe('AuthService.register', () => {
  it('signs the new user in and sends the confirmation link in their language, without storing the language', async () => {
    const { service, users, verification } = setup();
    users.create.mockResolvedValue(sami);
    const result = await service.register({ email: 'sami@test.tn', password: 'password123', firstName: 'Sami', lastName: 'T', role: 'TRAVELER', lang: 'fr' });
    expect(users.create).toHaveBeenCalledWith({ email: 'sami@test.tn', passwordHash: 'new-hash', firstName: 'Sami', lastName: 'T', role: 'TRAVELER' });
    expect(verification.send).toHaveBeenCalledWith(sami, 'fr');
    expect(result).toMatchObject({ accessToken: 'jwt', user: sami });
  });
});

describe('AuthService.login', () => {
  it('returns a token and the user for the right password', async () => {
    const { service, users, hasher } = setup();
    users.findCredentials.mockResolvedValue({ user: sami, passwordHash: 'hash' });
    hasher.verify.mockResolvedValue(true);
    await expect(service.login({ email: sami.email, password: 'ok' }, ip)).resolves.toMatchObject({ accessToken: 'jwt', user: sami });
  });

  it('still checks a hash for an unknown email (no timing leak), then refuses', async () => {
    const { service, users, hasher } = setup();
    users.findCredentials.mockResolvedValue(null);
    hasher.verify.mockResolvedValue(false);
    await expect(service.login({ email: 'nobody@test.tn', password: 'x' }, ip)).rejects.toThrow(UnauthorizedException);
    expect(hasher.verify).toHaveBeenCalledWith('x', undefined);
  });

  it('refuses a wrong password with the same message', async () => {
    const { service, users, hasher } = setup();
    users.findCredentials.mockResolvedValue({ user: sami, passwordHash: 'hash' });
    hasher.verify.mockResolvedValue(false);
    await expect(service.login({ email: sami.email, password: 'bad' }, ip)).rejects.toThrow('Invalid email or password');
  });

  it('counts successful and failed sign-ins for the monitoring dashboard', async () => {
    const { service, users, hasher, metrics } = setup();
    users.findCredentials.mockResolvedValue({ user: sami, passwordHash: 'hash' });
    hasher.verify.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await service.login({ email: sami.email, password: 'ok' }, ip);
    await service.login({ email: sami.email, password: 'bad' }, ip).catch(() => undefined);
    expect(metrics.logins.inc.mock.calls).toEqual([[{ result: 'success' }], [{ result: 'failure' }]]);
  });
});

describe('AuthService.login with two-step sign-in', () => {
  it('gives a challenge instead of a session after the right password, and counts nothing yet', async () => {
    const { service, users, hasher, tokens, metrics, twoFactor } = setup();
    users.findCredentials.mockResolvedValue({ user: sami, passwordHash: 'hash' });
    hasher.verify.mockResolvedValue(true);
    twoFactor.isOn.mockResolvedValue(true);
    await expect(service.login({ email: sami.email, password: 'ok' }, ip)).resolves.toEqual({ twoFactorRequired: true, challenge: 'challenge-for-3' });
    expect(tokens.issue).not.toHaveBeenCalled();
    expect(metrics.logins.inc).not.toHaveBeenCalled(); // counted once the code is checked
  });

  it("doesn't say whether two-step sign-in is on before the password is right", async () => {
    const { service, users, hasher, twoFactor } = setup();
    users.findCredentials.mockResolvedValue({ user: sami, passwordHash: 'hash' });
    hasher.verify.mockResolvedValue(false);
    twoFactor.isOn.mockResolvedValue(true);
    await expect(service.login({ email: sami.email, password: 'bad' }, ip)).rejects.toThrow('Invalid email or password');
    expect(twoFactor.isOn).not.toHaveBeenCalled();
  });
});

describe('AuthService.login limits', () => {
  it("locks the email after 5 failures: even the right password then gets 429, without checking it", async () => {
    const { service, users, hasher, metrics } = setup();
    users.findCredentials.mockResolvedValue({ user: sami, passwordHash: 'hash' });
    hasher.verify.mockResolvedValue(false);
    for (let i = 0; i < 5; i++) await expect(service.login({ email: sami.email, password: 'bad' }, ip)).rejects.toThrow(UnauthorizedException);
    hasher.verify.mockClear().mockResolvedValue(true);
    await expect(service.login({ email: sami.email, password: 'ok' }, ip)).rejects.toMatchObject({ status: 429, retryAfter: 60 });
    expect(hasher.verify).not.toHaveBeenCalled();
    expect(metrics.logins.inc).toHaveBeenLastCalledWith({ result: 'blocked' });
  });

  it('a successful sign-in clears the failures', async () => {
    const { service, users, hasher } = setup();
    users.findCredentials.mockResolvedValue({ user: sami, passwordHash: 'hash' });
    hasher.verify.mockResolvedValue(false);
    for (let i = 0; i < 4; i++) await service.login({ email: sami.email, password: 'bad' }, ip).catch(() => undefined);
    hasher.verify.mockResolvedValueOnce(true);
    await service.login({ email: sami.email, password: 'ok' }, ip);
    for (let i = 0; i < 4; i++) await service.login({ email: sami.email, password: 'bad' }, ip).catch(() => undefined);
    await expect(service.login({ email: sami.email, password: 'bad' }, ip)).rejects.toThrow(UnauthorizedException); // 5th: still 401
  });
});

describe('AuthService password reset', () => {
  // The reset link is "emailed" through the logger: capture it instead of printing.
  let logSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('gives the same answer for unknown emails and stores nothing', async () => {
    const { service, users, prisma } = setup();
    users.findCredentials.mockResolvedValue(null);
    const answer = await service.forgotPassword('nobody@test.tn');
    expect(answer.message).toMatch(/If an account uses this email/);
    expect(prisma.passwordReset.create).not.toHaveBeenCalled();
  });

  it('stores only a hash of the token, valid for 30 minutes, and "emails" the link', async () => {
    const { service, users, prisma } = setup();
    users.findCredentials.mockResolvedValue({ user: sami, passwordHash: 'hash' });
    await service.forgotPassword(sami.email);

    const logged = logSpy.mock.calls[0][0] as string;
    const token = /token=([\w-]+)/.exec(logged)![1];
    const saved = prisma.passwordReset.create.mock.calls[0][0].data;
    expect(saved.tokenHash).toBe(sha256(token));
    expect(saved.tokenHash).not.toContain(token);
    expect(saved.expiresAt.getTime() - Date.now()).toBeGreaterThan(29 * 60_000);
  });

  it('changes the password with a valid link and marks it used', async () => {
    const { service, tx } = setup();
    tx.passwordReset.findUnique.mockResolvedValue({ id: 1, userId: 3, usedAt: null, expiresAt: new Date(Date.now() + 60_000) });
    await service.resetPassword({ token: 'a'.repeat(43), password: 'newpass123' });
    expect(tx.user.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { passwordHash: 'new-hash' } });
    expect(tx.passwordReset.updateMany).toHaveBeenCalledWith({ where: { id: 1, usedAt: null }, data: { usedAt: expect.any(Date) } });
  });

  it.each([
    ['unknown', null],
    ['expired', { id: 1, userId: 3, usedAt: null, expiresAt: new Date(Date.now() - 1000) }],
    ['already used', { id: 1, userId: 3, usedAt: new Date(), expiresAt: new Date(Date.now() + 60_000) }],
  ])('refuses an %s link', async (_label, reset) => {
    const { service, tx } = setup();
    tx.passwordReset.findUnique.mockResolvedValue(reset);
    await expect(service.resetPassword({ token: 'a'.repeat(43), password: 'newpass123' })).rejects.toThrow(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('refuses a link used at the same moment by another request', async () => {
    const { service, tx } = setup();
    tx.passwordReset.findUnique.mockResolvedValue({ id: 1, userId: 3, usedAt: null, expiresAt: new Date(Date.now() + 60_000) });
    tx.passwordReset.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.resetPassword({ token: 'a'.repeat(43), password: 'newpass123' })).rejects.toThrow(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});
