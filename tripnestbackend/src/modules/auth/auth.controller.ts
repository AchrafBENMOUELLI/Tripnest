import { Body, Controller, Get, HttpCode, Ip, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { AuthService } from './auth.service.js';
import { TooManySignIns } from './login-attempts.js';
import type { User } from './auth.types.js';
import { loginSchema, type LoginDto } from './dto/login.dto.js';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordDto,
  type ResetPasswordDto,
} from './dto/password-reset.dto.js';
import {
  resendVerificationSchema,
  verifyEmailSchema,
  type ResendVerificationDto,
  type VerifyEmailDto,
} from './dto/email-verification.dto.js';
import { registerSchema, type RegisterDto } from './dto/register.dto.js';
import { EmailVerificationService, TooSoonToResend } from './email-verification.service.js';
import {
  codeSchema,
  secondFactorSchema,
  signInCodeSchema,
  type CodeDto,
  type SecondFactorDto,
  type SignInCodeDto,
} from './dto/two-factor.dto.js';
import { TwoFactorService } from './two-factor/two-factor.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly twoFactor: TwoFactorService,
    private readonly verification: EmailVerificationService,
  ) {}

  @Public()
  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterDto) {
    return this.authService.register(body);
  }

  @Public()
  @Post('login')
  @HttpCode(200) // signing in creates nothing, so 200 rather than 201
  async login(
    @Body({ schema: loginSchema }) body: LoginDto,
    @Ip() ip: string, // the visitor's address, also behind the website's server (trust proxy, app.setup.ts)
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      return await this.authService.login(body, ip);
    } catch (e) {
      if (e instanceof TooManySignIns) res.setHeader('Retry-After', String(e.retryAfter));
      throw e;
    }
  }

  /** Second step of signing in, for accounts with two-step sign-in: the challenge plus a code. */
  @Public()
  @Post('login/code')
  @HttpCode(200)
  loginCode(@Body({ schema: signInCodeSchema }) body: SignInCodeDto) {
    return this.twoFactor.finishSignIn(body);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  forgotPassword(@Body({ schema: forgotPasswordSchema }) body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body({ schema: resetPasswordSchema }) body: ResetPasswordDto) {
    return this.authService.resetPassword(body);
  }

  /** The link from the confirmation email. Public: it may be opened on a device where nobody is signed in. */
  @Public()
  @Post('verify-email')
  @HttpCode(200)
  verifyEmail(@Body({ schema: verifyEmailSchema }) body: VerifyEmailDto) {
    return this.verification.verify(body.token);
  }

  /** "Send again" from the website's banner: once a minute at most. */
  @Post('verify-email/resend')
  @HttpCode(200)
  @Can.Anyone()
  async resendVerification(
    @CurrentUser() user: User,
    @Body({ schema: resendVerificationSchema }) body: ResendVerificationDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      return await this.verification.resend(user, body.lang);
    } catch (e) {
      if (e instanceof TooSoonToResend) res.setHeader('Retry-After', String(e.retryAfter));
      throw e;
    }
  }

  @Get('me')
  @Can.Anyone() // any signed-in user
  me(@CurrentUser() user: User) {
    return user;
  }

  // ---- Two-step sign-in, for the signed-in user (see TwoFactorService) ----

  @Get('two-factor')
  @Can.Anyone()
  twoFactorStatus(@CurrentUser() user: User) {
    return this.twoFactor.status(user);
  }

  /** The secret and its otpauth:// link, for the QR code. Nothing changes until /confirm. */
  @Post('two-factor/setup')
  @HttpCode(200)
  @Can.Anyone()
  twoFactorSetup(@CurrentUser() user: User) {
    return this.twoFactor.setup(user);
  }

  @Post('two-factor/confirm')
  @HttpCode(200)
  @Can.Anyone()
  twoFactorConfirm(@CurrentUser() user: User, @Body({ schema: codeSchema }) body: CodeDto) {
    return this.twoFactor.confirm(user, body.code);
  }

  @Post('two-factor/disable')
  @HttpCode(200)
  @Can.Anyone()
  twoFactorDisable(@CurrentUser() user: User, @Body({ schema: secondFactorSchema }) body: SecondFactorDto) {
    return this.twoFactor.disable(user, body);
  }

  @Post('two-factor/recovery-codes')
  @HttpCode(200)
  @Can.Anyone()
  twoFactorRecoveryCodes(@CurrentUser() user: User, @Body({ schema: secondFactorSchema }) body: SecondFactorDto) {
    return this.twoFactor.newRecoveryCodes(user, body);
  }
}
