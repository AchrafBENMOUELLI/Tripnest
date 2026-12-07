import { BadRequestException, ConflictException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { AuthenticationError, MfaAlreadyEnrolledError, type MfaService, type TokenService } from '@nestjs/authentication';
import type { MetricsService } from '../../../observability/metrics.service.js';
import type { AutomationEventsService } from '../../automation/automation-events.service.js';
import type { NotificationsService } from '../../notifications/notifications.service.js';
import type { UsersService } from '../../users/users.service.js';
import type { User } from '../auth.types.js';
import type { PrismaMfaStore } from './prisma-mfa.store.js';
import { SignInChallenges } from './sign-in-challenges.js';
import { TooManyCodes, TwoFactorService } from './two-factor.service.js';

const sami = { id: 3, email: 'sami@test.tn', role: 'TRAVELER' } as User;
const admin = { id: 1, email: 'admin@test.tn', role: 'ADMIN' } as User;

function setup({ on = true } = {}) {
  const mfa = {
    isEnrolled: vi.fn().mockResolvedValue(on),
    enroll: vi.fn().mockResolvedValue({ secret: 'SECRET', uri: 'otpauth://totp/TripNest:sami' }),
    confirm: vi.fn().mockResolvedValue(true),
    verifyTotp: vi.fn().mockResolvedValue(true),
    verifyRecoveryCode: vi.fn().mockResolvedValue(true),
    generateRecoveryCodes: vi.fn().mockResolvedValue(['aaaaa-11111', 'bbbbb-22222']),
    remainingRecoveryCodes: vi.fn().mockResolvedValue(10),
  };
  const store = { countMfaFailures: vi.fn().mockResolvedValue(1), forget: vi.fn() };
  const tokens = { issue: vi.fn().mockResolvedValue({ accessToken: 'jwt', expiresIn: 86400 }) };
  const challenges = new SignInChallenges();
  const users = { findById: vi.fn().mockResolvedValue(sami) };
  const notifications = { twoFactorChanged: vi.fn().mockResolvedValue(undefined) };
  const events = { twoFactorChanged: vi.fn().mockResolvedValue(undefined) };
  const metrics = { logins: { inc: vi.fn() } };
  const service = new TwoFactorService(
    mfa as unknown as MfaService,
    store as unknown as PrismaMfaStore,
    tokens as unknown as TokenService,
    challenges,
    users as unknown as UsersService,
    notifications as unknown as NotificationsService,
    events as unknown as AutomationEventsService,
    metrics as unknown as MetricsService,
  );
  return { service, mfa, store, tokens, challenges, users, notifications, events, metrics };
}

describe('TwoFactorService: signing in', () => {
  it('gives the session for the right code, with the package checking it, and spends the challenge', async () => {
    const { service, tokens, metrics } = setup();
    const { challenge } = service.startSignIn(sami.id);
    await expect(service.finishSignIn({ challenge, code: '123456' })).resolves.toEqual({ accessToken: 'jwt', expiresIn: 86400, user: sami });
    expect(tokens.issue).toHaveBeenCalledWith('3', { method: 'password', secondFactor: { code: '123456' } });
    expect(metrics.logins.inc).toHaveBeenCalledWith({ result: 'success' });
    await expect(service.finishSignIn({ challenge, code: '123456' })).rejects.toThrow('This sign-in has expired');
  });

  it('accepts a recovery code instead', async () => {
    const { service, tokens } = setup();
    const { challenge } = service.startSignIn(sami.id);
    await service.finishSignIn({ challenge, recoveryCode: 'aaaaa-11111' });
    expect(tokens.issue).toHaveBeenCalledWith('3', { method: 'password', secondFactor: { recoveryCode: 'aaaaa-11111' } });
  });

  it('refuses a wrong code with 401, and the challenge still works for the next try', async () => {
    const { service, tokens, metrics } = setup();
    const { challenge } = service.startSignIn(sami.id);
    tokens.issue.mockRejectedValueOnce(new AuthenticationError('Invalid code', { code: 'mfa_required' }));
    const wrong = service.finishSignIn({ challenge, code: '000000' });
    await expect(wrong).rejects.toThrow(UnauthorizedException);
    await expect(wrong).rejects.toThrow("That code isn't right");
    expect(metrics.logins.inc).toHaveBeenCalledWith({ result: 'failure' });
    await expect(service.finishSignIn({ challenge, code: '123456' })).resolves.toMatchObject({ accessToken: 'jwt' });
  });

  it('answers 429 once the account had 5 wrong codes', async () => {
    const { service, tokens, store, metrics } = setup();
    const { challenge } = service.startSignIn(sami.id);
    tokens.issue.mockRejectedValue(new AuthenticationError('Invalid code', { code: 'mfa_required' }));
    store.countMfaFailures.mockResolvedValue(5);
    await expect(service.finishSignIn({ challenge, code: '000000' })).rejects.toBeInstanceOf(TooManyCodes);
    expect(metrics.logins.inc).toHaveBeenCalledWith({ result: 'blocked' });
  });

  it('refuses an unknown challenge without trying the code', async () => {
    const { service, tokens } = setup();
    await expect(service.finishSignIn({ challenge: 'made-up', code: '123456' })).rejects.toThrow(UnauthorizedException);
    expect(tokens.issue).not.toHaveBeenCalled();
  });
});

describe('TwoFactorService: turning it on', () => {
  it('confirms with the first code, returns the recovery codes and tells the user', async () => {
    const { service, mfa, notifications, events } = setup({ on: false });
    await expect(service.setup(sami)).resolves.toEqual({ secret: 'SECRET', uri: 'otpauth://totp/TripNest:sami' });
    await expect(service.confirm(sami, '123456')).resolves.toEqual({ recoveryCodes: ['aaaaa-11111', 'bbbbb-22222'] });
    expect(mfa.confirm).toHaveBeenCalledWith('3', '123456');
    expect(notifications.twoFactorChanged).toHaveBeenCalledWith(3, true);
    expect(events.twoFactorChanged).toHaveBeenCalledWith(3, true);
  });

  it('refuses a wrong first code with 400 (the session stays signed in)', async () => {
    const { service, mfa, notifications, metrics } = setup({ on: false });
    mfa.confirm.mockResolvedValue(false);
    await expect(service.confirm(sami, '000000')).rejects.toThrow(BadRequestException);
    expect(notifications.twoFactorChanged).not.toHaveBeenCalled();
    expect(metrics.logins.inc).not.toHaveBeenCalled(); // not a sign-in
  });

  it('answers 409 when it is already on', async () => {
    const { service, mfa } = setup();
    mfa.enroll.mockRejectedValue(new MfaAlreadyEnrolledError('3'));
    await expect(service.setup(sami)).rejects.toThrow(ConflictException);
    await expect(service.confirm(sami, '123456')).rejects.toThrow(ConflictException);
  });
});

describe('TwoFactorService: turning it off and new recovery codes', () => {
  it('turns it off only after a right code, and tells the user', async () => {
    const { service, mfa, store, notifications, events } = setup();
    mfa.verifyTotp.mockResolvedValueOnce(false);
    await expect(service.disable(sami, { code: '000000' })).rejects.toThrow(BadRequestException);
    expect(store.forget).not.toHaveBeenCalled();
    await expect(service.disable(sami, { code: '123456' })).resolves.toEqual({ enabled: false });
    expect(store.forget).toHaveBeenCalledWith('3');
    expect(notifications.twoFactorChanged).toHaveBeenCalledWith(3, false);
    expect(events.twoFactorChanged).toHaveBeenCalledWith(3, false);
  });

  it('accepts a recovery code to turn it off (lost phone)', async () => {
    const { service, mfa, store } = setup();
    await service.disable(sami, { recoveryCode: 'aaaaa-11111' });
    expect(mfa.verifyRecoveryCode).toHaveBeenCalledWith('3', 'aaaaa-11111');
    expect(store.forget).toHaveBeenCalled();
  });

  it('makes new recovery codes after a code', async () => {
    const { service, mfa } = setup();
    await expect(service.newRecoveryCodes(sami, { code: '123456' })).resolves.toEqual({ recoveryCodes: ['aaaaa-11111', 'bbbbb-22222'] });
    mfa.verifyTotp.mockResolvedValue(false);
    await expect(service.newRecoveryCodes(sami, { code: '000000' })).rejects.toThrow(BadRequestException);
  });

  it('answers 400 when it is not on', async () => {
    const { service } = setup({ on: false });
    await expect(service.disable(sami, { code: '123456' })).rejects.toThrow('not on');
    await expect(service.newRecoveryCodes(sami, { code: '123456' })).rejects.toThrow('not on');
  });
});

describe('TwoFactorService: an admin turning it off', () => {
  it('removes it without a code and tells the user it was an admin', async () => {
    const { service, store, notifications, events } = setup();
    await service.adminDisable(admin, 3);
    expect(store.forget).toHaveBeenCalledWith('3');
    expect(notifications.twoFactorChanged).toHaveBeenCalledWith(3, false, { byAdmin: true });
    expect(events.twoFactorChanged).toHaveBeenCalledWith(3, false, { byAdmin: true });
  });

  it('answers 404 for an unknown user and 409 when it is off', async () => {
    const unknown = setup();
    unknown.users.findById.mockResolvedValue(null);
    await expect(unknown.service.adminDisable(admin, 99)).rejects.toThrow(NotFoundException);
    const off = setup({ on: false });
    await expect(off.service.adminDisable(admin, 3)).rejects.toThrow(ConflictException);
  });

  it('refuses an admin their own account: that needs a code, from the profile', async () => {
    const { service, store } = setup();
    await expect(service.adminDisable(admin, admin.id)).rejects.toThrow(BadRequestException);
    expect(store.forget).not.toHaveBeenCalled();
  });
});
