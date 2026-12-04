import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import { NotificationsService } from './notifications.service.js';

/** The signed-in user's own notifications (the bell in the site's header). */
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** The latest 20 and the unread count. */
  @Get()
  @Can.Anyone()
  list(@CurrentUser() user: User) {
    return this.notifications.list(user);
  }

  /** Just the count, for the badge (cheap enough to ask every 30 seconds). */
  @Get('unread-count')
  @Can.Anyone()
  async unreadCount(@CurrentUser() user: User) {
    return { unread: await this.notifications.unreadCount(user) };
  }

  @Post('read-all')
  @HttpCode(204)
  @Can.Anyone()
  markAllRead(@CurrentUser() user: User) {
    return this.notifications.markAllRead(user);
  }

  @Post(':id/read')
  @HttpCode(204)
  @Can.Anyone()
  markRead(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.notifications.markRead(user, id);
  }
}
