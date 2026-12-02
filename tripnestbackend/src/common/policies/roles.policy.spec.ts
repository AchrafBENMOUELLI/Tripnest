import type { User } from '../../modules/auth/auth.types.js';
import { RolesPolicy } from './roles.policy.js';

describe('RolesPolicy', () => {
  const policy = new RolesPolicy();
  const as = (role: User['role']) => ({ role }) as User;

  it('lets admins through every check', () => {
    expect(policy.before(as('ADMIN'))).toBe(true);
  });

  it('defers to the ability check for everyone else', () => {
    expect(policy.before(as('PROVIDER'))).toBeUndefined();
    expect(policy.before(null)).toBeUndefined();
  });

  it('allows provider routes to providers only', () => {
    expect(policy.provider(as('PROVIDER'))).toBe(true);
    expect(policy.provider(as('TRAVELER'))).toBe(false);
  });

  it('never allows admin routes to non-admins', () => {
    expect(policy.admin(as('PROVIDER'))).toBe(false);
    expect(policy.admin(as('TRAVELER'))).toBe(false);
  });
});
