import { Module } from '@nestjs/common';
import { AutomationKeyGuard } from '../automation/automation-key.guard.js';
import { LiveConnections } from './live-connections.js';
import { LiveGateway } from './live.gateway.js';
import { LivePasses } from './live-passes.js';
import { MessageEmailsController, MessagesController } from './messages.controller.js';
import { MessagesService } from './messages.service.js';

/** Traveler-host conversations: REST routes, the live connection (socket.io /live), and the n8n email endpoints. */
@Module({
  controllers: [MessagesController, MessageEmailsController],
  providers: [MessagesService, LivePasses, LiveConnections, LiveGateway, AutomationKeyGuard],
  exports: [LiveConnections],
})
export class MessagesModule {}
