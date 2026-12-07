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
import { registerSchema, type RegisterDto } from './dto/register.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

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

  @Get('me')
  @Can.Anyone() // any signed-in user
  me(@CurrentUser() user: User) {
    return user;
  }
}
