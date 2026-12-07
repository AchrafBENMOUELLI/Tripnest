import { Injectable } from '@nestjs/common';
import type { Namespace } from 'socket.io';

/** The room every connection of a user joins: messages are sent to people, not to sockets. */
export const roomOf = (userId: number) => `user:${userId}`;

/**
 * Who is connected right now, and sending to them. The gateway fills it; MessagesService uses it
 * to push messages and to skip the "unread message" email for someone who is on the site.
 * One API instance: the rooms live in this process.
 */
@Injectable()
export class LiveConnections {
  private namespace?: Namespace;
  private readonly online = new Map<number, number>(); // userId -> open connections

  attach(namespace: Namespace) {
    this.namespace = namespace;
  }

  connected(userId: number) {
    this.online.set(userId, (this.online.get(userId) ?? 0) + 1);
  }

  disconnected(userId: number) {
    const left = (this.online.get(userId) ?? 1) - 1;
    if (left > 0) this.online.set(userId, left);
    else this.online.delete(userId);
  }

  isOnline(userId: number) {
    return this.online.has(userId);
  }

  /** Every open connection of this user gets the event (several tabs, phone and computer). */
  send(userId: number, event: string, data: unknown) {
    this.namespace?.to(roomOf(userId)).emit(event, data);
  }

  /** Closes the user's connections: the account was deleted. */
  close(userId: number) {
    this.namespace?.in(roomOf(userId)).disconnectSockets(true);
  }
}
