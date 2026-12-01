import { Policy, type PolicyBefore } from '@nestjs/authorization';
import type { User } from '../../modules/auth/auth.types.js';

/**
 * Role checks for routes:
 *   @Can(RolesPolicy, 'provider')  -> providers (and admins)
 *   @Can(RolesPolicy, 'admin')     -> admins only
 * Ownership (is this MY listing / booking?) is checked in the services.
 */
@Policy()
export class RolesPolicy implements PolicyBefore<User> {
  // Admins pass every check of this policy.
  before(user: User | null) {
    if (user?.role === 'ADMIN') return true;
  }

  provider(user: User | null) {
    return user?.role === 'PROVIDER';
  }

  admin(_user: User | null) {
    return false; // only reachable for non-admins, since before() already let admins in
  }
}
