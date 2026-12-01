import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { AuthService } from './auth.service.js';
import type { User } from './auth.types.js';
import { loginSchema, type LoginDto } from './dto/login.dto.js';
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
  login(@Body({ schema: loginSchema }) body: LoginDto) {
    return this.authService.login(body);
  }

  @Get('me')
  @Can.Anyone() // any signed-in user
  me(@CurrentUser() user: User) {
    return user;
  }
}
