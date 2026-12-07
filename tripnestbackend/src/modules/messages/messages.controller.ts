import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import { AutomationKeyGuard } from '../automation/automation-key.guard.js';
import { MAX_MESSAGE_LENGTH } from './conversation-rules.js';
import { LivePasses } from './live-passes.js';
import { MessagesService } from './messages.service.js';

const sendSchema = z.object({ text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH) });
const emailedSchema = z.object({ recipientId: idSchema });

/** When the caller's sign-in token expires (seconds in the token, ms here); the guard already checked it. */
function signInEndsAt(authorization: string | undefined) {
  try {
    const payload = JSON.parse(Buffer.from(authorization!.split('.')[1], 'base64url').toString()) as { exp?: number };
    if (typeof payload.exp === 'number') return payload.exp * 1000;
  } catch {
    // fall through
  }
  return Date.now() + 60 * 60 * 1000;
}

/** Messages of a booking: only its traveler and its host (anyone else: 404). */
@Controller()
export class MessagesController {
  constructor(
    private readonly messages: MessagesService,
    private readonly passes: LivePasses,
  ) {}

  @Get('messages')
  @Can.Anyone()
  conversations(@CurrentUser() user: User) {
    return this.messages.conversations(user);
  }

  @Get('messages/unread-count')
  @Can.Anyone()
  unreadCount(@CurrentUser() user: User) {
    return this.messages.unreadCount(user.id);
  }

  /** A one-use pass for the live connection (the browser can't read the sign-in cookie). */
  @Post('messages/live-pass')
  @HttpCode(200)
  @Can.Anyone()
  livePass(@CurrentUser() user: User, @Headers('authorization') authorization: string | undefined) {
    return { pass: this.passes.create(user.id, signInEndsAt(authorization)) };
  }

  @Get('bookings/:id/messages')
  @Can.Anyone()
  thread(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Query('before', { schema: idSchema.optional() }) before: number | undefined,
  ) {
    return this.messages.thread(user, id, before);
  }

  @Post('bookings/:id/messages')
  @Can.Anyone()
  send(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number, @Body({ schema: sendSchema }) body: z.infer<typeof sendSchema>) {
    return this.messages.send(user, id, body.text);
  }

  @Post('bookings/:id/messages/read')
  @HttpCode(200)
  @Can.Anyone()
  markRead(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.messages.markRead(user, id);
  }
}

/** For the n8n "unread messages" workflow (automation/n8n/workflows/unread-messages.json). */
@Controller('automation')
@Public()
@UseGuards(AutomationKeyGuard)
export class MessageEmailsController {
  constructor(private readonly messages: MessagesService) {}

  @Get('unread-messages')
  dueEmails() {
    return this.messages.dueEmails();
  }

  @Post('bookings/:id/messages-emailed')
  @HttpCode(200)
  markEmailed(@Param('id', { schema: idSchema }) id: number, @Body({ schema: emailedSchema }) body: z.infer<typeof emailedSchema>) {
    return this.messages.markEmailed(id, body.recipientId);
  }
}
