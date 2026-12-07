import { Logger } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { LiveConnections, roomOf } from './live-connections.js';
import { LivePasses } from './live-passes.js';
import { MessagesService } from './messages.service.js';

type LiveSocket = Socket<Record<string, never>, Record<string, never>, Record<string, never>, { userId: number }>;

/** Browsers may connect from the website only (tests and tools send no Origin). */
function fromWebsite(origin: string | undefined, done: (err: Error | null, ok?: boolean) => void) {
  done(null, !origin || origin === (process.env.APP_URL ?? 'http://localhost:3001'));
}

/**
 * The live connection (socket.io, namespace /live) that pushes new messages, "Seen" and "…is typing".
 * Sending goes through POST /bookings/:id/messages, where validation and permissions apply; this
 * only pushes. A connection needs a one-use pass (LivePasses), checked before it is accepted, and
 * is closed when the sign-in that asked for the pass expires, or when the account is deleted.
 * @Public(): Nest's global HTTP guards also run on gateway events; the pass replaces them here.
 */
@Public()
@WebSocketGateway({ namespace: 'live', cors: { origin: fromWebsite } })
export class LiveGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger('Live');

  constructor(
    private readonly passes: LivePasses,
    private readonly connections: LiveConnections,
    private readonly messages: MessagesService,
  ) {}

  afterInit(namespace: Namespace) {
    this.connections.attach(namespace);
    // Runs before the connection is accepted: no pass, no connection (the client gets connect_error).
    namespace.use((socket: LiveSocket, next) => {
      const found = this.passes.spend(socket.handshake.auth?.pass);
      if (!found) return next(new Error('unauthorized'));
      socket.data.userId = found.userId;
      const left = found.signInEndsAt - Date.now();
      if (left <= 0) return next(new Error('unauthorized'));
      const timer = setTimeout(() => socket.disconnect(true), Math.min(left, 2 ** 31 - 1));
      socket.once('disconnect', () => clearTimeout(timer));
      next();
    });
  }

  async handleConnection(socket: LiveSocket) {
    const { userId } = socket.data;
    if (!userId) return socket.disconnect(true);
    await socket.join(roomOf(userId));
    this.connections.connected(userId);
  }

  handleDisconnect(socket: LiveSocket) {
    if (socket.data.userId) this.connections.disconnected(socket.data.userId);
  }

  @SubscribeMessage('typing')
  async typing(@ConnectedSocket() socket: LiveSocket, @MessageBody() body: unknown) {
    const bookingId = Number((body as { bookingId?: unknown } | null)?.bookingId);
    if (!socket.data.userId || !Number.isInteger(bookingId) || bookingId <= 0) return;
    try {
      await this.messages.typing(socket.data.userId, bookingId);
    } catch (e) {
      this.logger.warn(`typing: ${(e as Error).message}`);
    }
  }
}
