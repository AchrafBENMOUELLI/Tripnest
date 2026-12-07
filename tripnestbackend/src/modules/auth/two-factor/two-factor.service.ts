import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationError, MfaAlreadyEnrolledError, MfaService, TokenService } from '@nestjs/authentication';
import { MetricsService } from '../../../observability/metrics.service.js';
import { AutomationEventsService } from '../../automation/automation-events.service.js';
import { NotificationsService } from '../../notifications/notifications.service.js';
import { UsersService } from '../../users/users.service.js';
import type { User } from '../auth.types.js';
import type { SecondFactorDto, SignInCodeDto } from '../dto/two-factor.dto.js';
import { MFA_LOCKOUT_MINUTES, MFA_MAX_ATTEMPTS } from './mfa-config.js';
import { PrismaMfaStore } from './prisma-mfa.store.js';
import { SignInChallenges } from './sign-in-challenges.js';

/** 429 once an account had too many wrong codes (MfaService then refuses every code for a while). */
export class TooManyCodes extends HttpException {
  constructor() {
    super(
      { statusCode: 429, message: `Too many wrong codes. Wait ${MFA_LOCKOUT_MINUTES} minutes, then try again.` },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

const WRONG_CODE = "That code isn't right. Check the code in your app and try again.";

/** The package's user id is the User id as text. */
const uid = (id: number) => String(id);

/**
 * Two-step sign-in: an authenticator app's 6-digit code after the password.
 * MfaService (@nestjs/authentication) does the cryptography, the one-use codes and the lockout;
 * this service adds TripNest's rules: who may do what, the sign-in challenge, the bell and emails.
 *
 * Turning it off and making new recovery codes ask for a code (or a recovery code) in the same
 * request: a session that only knows the password can't remove the second factor.
 */
@Injectable()
export class TwoFactorService {
  constructor(
    private readonly mfa: MfaService,
    private readonly store: PrismaMfaStore,
    private readonly tokens: TokenService,
    private readonly challenges: SignInChallenges,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
    private readonly events: AutomationEventsService,
    private readonly metrics: MetricsService,
  ) {}

  isOn(userId: number) {
    return this.mfa.isEnrolled(uid(userId));
  }

  async status(user: User) {
    const enabled = await this.isOn(user.id);
    return { enabled, recoveryCodesLeft: enabled ? await this.mfa.remainingRecoveryCodes(uid(user.id)) : 0 };
  }

  /** Step 1 of turning it on: a new secret, for the QR code. Not active until confirm(). */
  async setup(user: User) {
    try {
      const { secret, uri } = await this.mfa.enroll(uid(user.id), user.email);
      return { secret, uri };
    } catch (e) {
      if (e instanceof MfaAlreadyEnrolledError) throw new ConflictException('Two-step sign-in is already on.');
      throw e;
    }
  }

  /** Step 2: the first code proves the app works. Then the recovery codes, shown this once. */
  async confirm(user: User, code: string) {
    if (await this.isOn(user.id)) throw new ConflictException('Two-step sign-in is already on.');
    if (!(await this.mfa.confirm(uid(user.id), code))) await this.refuse(user.id);
    const recoveryCodes = await this.mfa.generateRecoveryCodes(uid(user.id));
    void this.notifications.twoFactorChanged(user.id, true);
    void this.events.twoFactorChanged(user.id, true);
    return { recoveryCodes };
  }

  /** Turns it off, after a code from the app or a recovery code. */
  async disable(user: User, factor: SecondFactorDto) {
    await this.requireOn(user.id);
    await this.verify(user.id, factor);
    await this.store.forget(uid(user.id));
    void this.notifications.twoFactorChanged(user.id, false);
    void this.events.twoFactorChanged(user.id, false);
    return { enabled: false };
  }

  /** A new batch of recovery codes (the old ones stop working), after a code. */
  async newRecoveryCodes(user: User, factor: SecondFactorDto) {
    await this.requireOn(user.id);
    await this.verify(user.id, factor);
    return { recoveryCodes: await this.mfa.generateRecoveryCodes(uid(user.id)) };
  }

  /**
   * An admin turns it off for someone who lost both their phone and their recovery codes.
   * Not for their own account: that goes through the profile, with a code like everyone.
   */
  async adminDisable(admin: User, userId: number) {
    if (userId === admin.id) throw new BadRequestException('Turn off your own two-step sign-in from your profile.');
    if (!(await this.users.findById(userId))) throw new NotFoundException('User not found');
    if (!(await this.isOn(userId))) throw new ConflictException('Two-step sign-in is not on for this user.');
    await this.store.forget(uid(userId));
    void this.notifications.twoFactorChanged(userId, false, { byAdmin: true });
    void this.events.twoFactorChanged(userId, false, { byAdmin: true });
  }

  /** After a right password: a challenge to send back with the code, instead of a session. */
  startSignIn(userId: number) {
    return { twoFactorRequired: true as const, challenge: this.challenges.create(userId) };
  }

  /** The sign-in's second step: a right code gives the session (its token says a code was checked). */
  async finishSignIn({ challenge, ...factor }: SignInCodeDto) {
    const userId = this.challenges.find(challenge);
    if (userId === undefined) throw new UnauthorizedException('This sign-in has expired. Enter your email and password again.');
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException('This sign-in has expired. Enter your email and password again.');
    try {
      const { accessToken, expiresIn } = await this.tokens.issue(uid(userId), { method: 'password', secondFactor: factor });
      this.challenges.spend(challenge);
      this.metrics.logins.inc({ result: 'success' });
      return { accessToken, expiresIn, user };
    } catch (e) {
      if (!(e instanceof AuthenticationError)) throw e;
      return this.refuse(userId, { atSignIn: true });
    }
  }

  private async requireOn(userId: number) {
    if (!(await this.isOn(userId))) throw new BadRequestException('Two-step sign-in is not on.');
  }

  private async verify(userId: number, factor: SecondFactorDto) {
    const ok =
      'code' in factor
        ? await this.mfa.verifyTotp(uid(userId), factor.code)
        : await this.mfa.verifyRecoveryCode(uid(userId), factor.recoveryCode);
    if (!ok) await this.refuse(userId);
  }

  /**
   * A wrong code: 429 once the account is locked, else 401 at sign-in and 400 on the profile
   * (a 401 there would read as "signed out" to the website).
   */
  private async refuse(userId: number, { atSignIn = false } = {}): Promise<never> {
    const locked = (await this.store.countMfaFailures(uid(userId), MFA_LOCKOUT_MINUTES * 60_000, Date.now())) >= MFA_MAX_ATTEMPTS;
    if (atSignIn) this.metrics.logins.inc({ result: locked ? 'blocked' : 'failure' });
    if (locked) throw new TooManyCodes();
    throw atSignIn ? new UnauthorizedException(WRONG_CODE) : new BadRequestException(WRONG_CODE);
  }
}
