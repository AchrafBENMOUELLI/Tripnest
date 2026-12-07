import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { MetricsService } from '../../observability/metrics.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { EmailVerificationService } from './email-verification.service.js';
import { LoginAttempts, TooManySignIns } from './login-attempts.js';
import { TwoFactorService } from './two-factor/two-factor.service.js';
import type { User } from './auth.types.js';
import type { LoginDto } from './dto/login.dto.js';
import type { ResetPasswordDto } from './dto/password-reset.dto.js';
import type { RegisterDto } from './dto/register.dto.js';

const RESET_TTL_MS = 30 * 60 * 1000; // reset links work for 30 minutes
const sha256 = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly metrics: MetricsService,
    private readonly attempts: LoginAttempts,
    private readonly twoFactor: TwoFactorService,
    private readonly verification: EmailVerificationService,
  ) {}

  /** Signs the new user in at once; a link to confirm the email is sent (until then: no booking, no listing). */
  async register({ password, lang, ...data }: RegisterDto) {
    const passwordHash = await this.passwordHasher.hash(password);
    const user = await this.users.create({ ...data, passwordHash }); // 409 if the email exists
    await this.verification.send(user, lang);
    return this.session(user);
  }

  /**
   * `address`: the caller's IP, for the per-address limit (login-attempts.ts).
   * With two-step sign-in on, a right password gives `{ twoFactorRequired, challenge }` instead of
   * a session: POST /auth/login/code then finishes with a code (TwoFactorService.finishSignIn).
   */
  async login({ email, password }: LoginDto, address: string) {
    // Locked (too many failures on this email or from this address): refused before the password is checked.
    try {
      this.attempts.check(email, address);
    } catch (e) {
      if (e instanceof TooManySignIns) this.metrics.logins.inc({ result: 'blocked' });
      throw e;
    }
    const found = await this.users.findCredentials(email);
    // verify() checks a dummy hash when there is no user, so an unknown email
    // takes as long as a wrong password and doesn't reveal which emails exist.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found) {
      this.metrics.logins.inc({ result: 'failure' });
      this.attempts.failed(email, address); // unknown emails count too: the limit doesn't tell them apart
      throw new UnauthorizedException('Invalid email or password');
    }
    this.attempts.succeeded(email);
    // The metric counts this sign-in once its code is checked.
    if (await this.twoFactor.isOn(found.user.id)) return this.twoFactor.startSignIn(found.user.id);
    this.metrics.logins.inc({ result: 'success' });
    return this.session(found.user);
  }

  /**
   * Starts a password reset. The answer is the same whether or not the email exists,
   * so the endpoint can't be used to find out who has an account.
   * Simulated email: the link is written to the API log (a real app would send it by email).
   */
  async forgotPassword(email: string) {
    const found = await this.users.findCredentials(email);
    if (found) {
      const token = randomBytes(32).toString('base64url');
      await this.prisma.passwordReset.create({
        data: { tokenHash: sha256(token), userId: found.user.id, expiresAt: new Date(Date.now() + RESET_TTL_MS) },
      });
      const appUrl = process.env.APP_URL ?? 'http://localhost:3001';
      this.logger.log(`[simulated email to ${email}] Reset your password: ${appUrl}/reset-password?token=${token}`);
    }
    return { message: 'If an account uses this email, a reset link is on its way.' };
  }

  /** Sets a new password from a valid, unused, unexpired link. Each link works once. */
  async resetPassword({ token, password }: ResetPasswordDto) {
    const passwordHash = await this.passwordHasher.hash(password);
    const invalid = new BadRequestException('This reset link is invalid or has expired. Ask for a new one.');
    await this.prisma.$transaction(async (tx) => {
      const reset = await tx.passwordReset.findUnique({ where: { tokenHash: sha256(token) } });
      if (!reset || reset.usedAt || reset.expiresAt < new Date()) throw invalid;
      // Conditional update: two requests with the same link can't both succeed.
      const { count } = await tx.passwordReset.updateMany({
        where: { id: reset.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (count === 0) throw invalid;
      await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    });
    return { message: 'Your password has been changed. You can sign in now.' };
  }

  private async session(user: User) {
    const { accessToken, expiresIn } = await this.tokens.issue(String(user.id), { method: 'password' });
    return { accessToken, expiresIn, user };
  }
}
