import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AutomationEventsService } from '../automation/automation-events.service.js';
import type { User } from './auth.types.js';
import type { Lang } from './dto/email-verification.dto.js';

export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // a link works for 24 hours
export const RESEND_EVERY_MS = 60 * 1000; // "Send again" at most once a minute

const sha256 = (token: string) => createHash('sha256').update(token).digest('hex');

/** 429 when "Send again" is pressed less than a minute after the last link. */
export class TooSoonToResend extends HttpException {
  constructor(readonly retryAfter: number) {
    super(
      { statusCode: 429, message: `A link was just sent. You can ask for a new one in ${retryAfter} seconds.`, retryAfter },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

/**
 * Confirming the email given at sign-up. Until then the account can't book or publish a listing
 * (requireVerifiedEmail). Each link is a random token; only its SHA-256 is stored, like password resets.
 * The email goes through n8n (account.verify_email) in the visitor's language; the link is also
 * written to the API log, so it can be followed when n8n is off.
 */
@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
  /** The clock: tests replace it. */
  now = () => Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: AutomationEventsService,
  ) {}

  /** A new link for this user, sent by email. */
  async send(user: Pick<User, 'id' | 'email'>, lang: Lang) {
    const token = randomBytes(32).toString('base64url');
    await this.prisma.emailVerification.create({
      data: { tokenHash: sha256(token), userId: user.id, expiresAt: new Date(this.now() + VERIFY_TTL_MS) },
    });
    const link = `${process.env.APP_URL ?? 'http://localhost:3001'}/verify-email?token=${token}`;
    this.logger.log(`[email to ${user.email}] Confirm your email: ${link}`);
    void this.events.verifyEmail(user.id, link, lang);
  }

  /** "Send again": refused once confirmed (409), and within a minute of the last link (429). */
  async resend(user: User, lang: Lang) {
    if (user.emailVerifiedAt) throw new ConflictException('Your email is already confirmed.');
    const last = await this.prisma.emailVerification.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    const wait = last ? last.createdAt.getTime() + RESEND_EVERY_MS - this.now() : 0;
    if (wait > 0) throw new TooSoonToResend(Math.ceil(wait / 1000));
    await this.send(user, lang);
    return { message: 'A new link is on its way. Check your inbox.' };
  }

  /**
   * Opening the link. Works without being signed in (the email may be opened on another device).
   * Each link works once; an already confirmed account still gets a success.
   */
  async verify(token: string) {
    const invalid = new BadRequestException('This confirmation link is invalid or has expired. Ask for a new one.');
    await this.prisma.$transaction(async (tx) => {
      const link = await tx.emailVerification.findUnique({ where: { tokenHash: sha256(token) } });
      if (!link || link.usedAt || link.expiresAt.getTime() < this.now()) throw invalid;
      // Conditional update: the same link opened twice at once can't succeed twice.
      const { count } = await tx.emailVerification.updateMany({
        where: { id: link.id, usedAt: null },
        data: { usedAt: new Date(this.now()) },
      });
      if (count === 0) throw invalid;
      await tx.user.updateMany({
        where: { id: link.userId, emailVerifiedAt: null },
        data: { emailVerifiedAt: new Date(this.now()) },
      });
    });
    return { message: 'Your email is confirmed.' };
  }
}
