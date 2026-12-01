import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersService } from '../users/users.service.js';
import type { User } from './auth.types.js';

/**
 * Reads "Authorization: Bearer <token>" on every request.
 * The token only carries the user id (sub); the user and role are loaded
 * from the database each time, so a role change or deletion applies at once.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate({ sub }: JwtClaims) {
    const id = Number(sub);
    return Number.isInteger(id) ? this.users.findById(id) : null;
  }
}
