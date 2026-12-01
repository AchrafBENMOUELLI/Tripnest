import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UsersService } from '../users/users.service.js';
import type { User } from './auth.types.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async register({ password, ...data }: RegisterDto) {
    const passwordHash = await this.passwordHasher.hash(password);
    const user = await this.users.create({ ...data, passwordHash }); // 409 if the email exists
    return this.session(user);
  }

  async login({ email, password }: LoginDto) {
    const found = await this.users.findCredentials(email);
    // verify() checks a dummy hash when there is no user, so an unknown email
    // takes as long as a wrong password and doesn't reveal which emails exist.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found) throw new UnauthorizedException('Invalid email or password');
    return this.session(found.user);
  }

  private async session(user: User) {
    const { accessToken, expiresIn } = await this.tokens.issue(String(user.id), { method: 'password' });
    return { accessToken, expiresIn, user };
  }
}
