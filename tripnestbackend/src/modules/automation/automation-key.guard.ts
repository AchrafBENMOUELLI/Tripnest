import { createHash, timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

export const AUTOMATION_KEY_HEADER = 'x-automation-key';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * The /automation routes are for n8n, not for people: they need the shared AUTOMATION_API_KEY
 * in the x-automation-key header. With no key configured they're closed to everyone.
 */
@Injectable()
export class AutomationKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.AUTOMATION_API_KEY;
    if (!expected) throw new ForbiddenException('Automation is turned off (no AUTOMATION_API_KEY)');
    const given = context.switchToHttp().getRequest<Request>().header(AUTOMATION_KEY_HEADER);
    // Compare hashes: same length whatever was sent, and in constant time.
    if (!given || !timingSafeEqual(digest(given), digest(expected))) {
      throw new UnauthorizedException('Missing or wrong automation key');
    }
    return true;
  }
}
