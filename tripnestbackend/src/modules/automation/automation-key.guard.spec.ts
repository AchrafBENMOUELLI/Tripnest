import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { AutomationKeyGuard } from './automation-key.guard.js';

/** Only n8n, holding AUTOMATION_API_KEY, may call /automation/*. */
const withHeader = (value?: string) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ header: () => value }) }) }) as unknown as ExecutionContext;

afterEach(() => vi.unstubAllEnvs());

describe('AutomationKeyGuard', () => {
  const guard = new AutomationKeyGuard();

  it('lets the right key through', () => {
    vi.stubEnv('AUTOMATION_API_KEY', 'local-key-0123456789');
    expect(guard.canActivate(withHeader('local-key-0123456789'))).toBe(true);
  });

  it('rejects a missing or wrong key with 401', () => {
    vi.stubEnv('AUTOMATION_API_KEY', 'local-key-0123456789');
    expect(() => guard.canActivate(withHeader())).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(withHeader('local-key'))).toThrow(UnauthorizedException);
  });

  it('is closed to everyone when no key is configured, even an empty header', () => {
    vi.stubEnv('AUTOMATION_API_KEY', '');
    expect(() => guard.canActivate(withHeader(''))).toThrow(ForbiddenException);
  });
});
