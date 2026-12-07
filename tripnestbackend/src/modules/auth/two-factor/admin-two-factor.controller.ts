import { Controller, Delete, HttpCode, Param } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../../common/policies/roles.policy.js';
import { idSchema } from '../../../common/validation.js';
import type { User } from '../auth.types.js';
import { TwoFactorService } from './two-factor.service.js';

/**
 * For someone who lost both their phone and their recovery codes: an admin turns two-step
 * sign-in off, and the user is told (bell and email). They sign in with the password again.
 */
@Controller('users')
export class AdminTwoFactorController {
  constructor(private readonly twoFactor: TwoFactorService) {}

  @Delete(':id/two-factor')
  @HttpCode(204)
  @Can(RolesPolicy, 'admin')
  disable(@CurrentUser() admin: User, @Param('id', { schema: idSchema }) id: number) {
    return this.twoFactor.adminDisable(admin, id);
  }
}
