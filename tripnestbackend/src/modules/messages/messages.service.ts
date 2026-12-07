import { ConflictException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import { personSelect as emailPersonSelect, toPerson } from '../automation/social-snapshots.js';
import { closesAt, EMAIL_AFTER_MS, isOpen, otherId, sideOf } from './conversation-rules.js';
import { LiveConnections } from './live-connections.js';

/** At most this many messages per person per minute. */
export const SEND_LIMIT = { count: 20, perMs: 60_000 };
const PAGE = 50;

export class TooManyMessages extends HttpException {
  constructor() {
    super({ statusCode: 429, message: 'You are sending messages too fast. Wait a moment, then try again.' }, HttpStatus.TOO_MANY_REQUESTS);
  }
}

const personSelect = { id: true, firstName: true, lastName: true, avatarUrl: true } satisfies Prisma.UserSelect;
const conversationInclude = {
  user: { select: personSelect },
  listing: { select: { id: true, title: true, type: true, imageUrls: true, providerId: true, provider: { select: personSelect } } },
} satisfies Prisma.BookingInclude;
const messageSelect = { id: true, body: true, createdAt: true, readAt: true, senderId: true } satisfies Prisma.MessageSelect;

/** Bookings where this user is the traveler or the host. */
const mine = (userId: number): Prisma.BookingWhereInput => ({ OR: [{ userId }, { listing: { providerId: userId } }] });

/**
 * Conversations between a booking's traveler and its host. Saved first, then pushed live to both
 * (LiveConnections); a refresh or another device reads the same history from here.
 * Anyone else gets 404, like a booking they can't see.
 */
@Injectable()
export class MessagesService {
  private readonly sent = new Map<number, number[]>(); // userId -> times of recent messages
  /** The clock: tests replace it. */
  now = () => Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly live: LiveConnections,
  ) {}

  /** The inbox: every conversation with at least one message, the latest first. */
  async conversations(user: User) {
    const bookings = await this.prisma.booking.findMany({
      where: { ...mine(user.id), messages: { some: {} } },
      include: {
        ...conversationInclude,
        messages: { orderBy: { createdAt: 'desc' }, take: 1, select: messageSelect },
        _count: { select: { messages: { where: { readAt: null, senderId: { not: user.id } } } } },
      },
      take: 200,
    });
    return bookings
      .map((b) => ({
        bookingId: b.id,
        side: sideOf(b, user.id)!,
        listing: { id: b.listing.id, title: b.listing.title, imageUrl: b.listing.imageUrls[0] ?? null },
        other: b.userId === user.id ? b.listing.provider : b.user,
        startDate: b.startDate,
        endDate: b.endDate,
        status: b.status,
        lastMessage: b.messages[0],
        unread: b._count.messages,
      }))
      .sort((a, b) => b.lastMessage.createdAt.getTime() - a.lastMessage.createdAt.getTime());
  }

  /** Messages sent to this user that they haven't opened yet (the header's envelope). */
  async unreadCount(userId: number) {
    const count = await this.prisma.message.count({ where: { readAt: null, senderId: { not: userId }, booking: mine(userId) } });
    return { count };
  }

  /** One conversation, the latest 50 messages (oldest first); `before` = a message id, for older ones. */
  async thread(user: User, bookingId: number, before?: number) {
    const booking = await this.visible(user, bookingId);
    const page = await this.prisma.message.findMany({
      where: { bookingId, ...(before ? { id: { lt: before } } : {}) },
      orderBy: { id: 'desc' },
      take: PAGE + 1,
      select: messageSelect,
    });
    const closes = closesAt(booking);
    return {
      booking: {
        id: booking.id,
        status: booking.status,
        startDate: booking.startDate,
        endDate: booking.endDate,
        listing: { id: booking.listing.id, title: booking.listing.title, type: booking.listing.type, imageUrl: booking.listing.imageUrls[0] ?? null },
        traveler: booking.user,
        host: booking.listing.provider,
      },
      side: sideOf(booking, user.id)!,
      canWrite: new Date(this.now()) < closes,
      closesAt: closes,
      messages: page.slice(0, PAGE).reverse(),
      hasMore: page.length > PAGE,
    };
  }

  async send(user: User, bookingId: number, text: string) {
    const booking = await this.visible(user, bookingId);
    if (!isOpen(booking, new Date(this.now()))) {
      throw new ConflictException('This conversation is closed: messages can be sent until 30 days after the stay or the cancellation.');
    }
    this.limit(user.id);
    const message = await this.prisma.message.create({ data: { bookingId, senderId: user.id, body: text }, select: messageSelect });
    const to = otherId(booking, user.id);
    // Both sides: the sender's other tabs show it too.
    for (const id of [user.id, to]) this.live.send(id, 'message', { bookingId, message });
    this.live.send(to, 'unread', await this.unreadCount(to));
    return message;
  }

  /** The reader opened the conversation: what the other person wrote is now read ("Seen" on their side). */
  async markRead(user: User, bookingId: number) {
    const booking = await this.visible(user, bookingId);
    const readAt = new Date(this.now());
    const { count } = await this.prisma.message.updateMany({
      where: { bookingId, senderId: { not: user.id }, readAt: null },
      data: { readAt },
    });
    if (count > 0) {
      this.live.send(otherId(booking, user.id), 'read', { bookingId, readAt });
      this.live.send(user.id, 'unread', await this.unreadCount(user.id)); // the reader's other tabs
    }
    return { read: count };
  }

  /** "…is typing": passed on to the other person, for a conversation this user is part of. */
  async typing(userId: number, bookingId: number) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId }, select: { userId: true, listing: { select: { providerId: true } } } });
    if (!booking || !sideOf(booking, userId)) return;
    this.live.send(otherId(booking, userId), 'typing', { bookingId, userId });
  }

  /**
   * For the n8n "unread messages" workflow: conversations where someone has had a message unread
   * for 10 minutes, isn't on the site, and wasn't emailed about it yet (once until they read).
   */
  async dueEmails() {
    const before = new Date(this.now() - EMAIL_AFTER_MS);
    const unread = await this.prisma.message.findMany({
      where: { readAt: null },
      orderBy: { createdAt: 'asc' },
      select: {
        body: true, createdAt: true, emailedAt: true, senderId: true,
        sender: { select: emailPersonSelect },
        booking: { select: { id: true, userId: true, user: { select: emailPersonSelect }, listing: { select: { title: true, providerId: true, provider: { select: emailPersonSelect } } } } },
      },
    });
    // One entry per (conversation, reader): the oldest unread message decides.
    const groups = new Map<string, typeof unread>();
    for (const m of unread) {
      const key = `${m.booking.id}:${m.senderId}`;
      groups.set(key, [...(groups.get(key) ?? []), m]);
    }
    const appUrl = process.env.APP_URL ?? 'http://localhost:3001';
    const items = [];
    for (const list of groups.values()) {
      const first = list[0];
      const b = first.booking;
      const readerId = otherId(b, first.senderId);
      if (first.createdAt > before || list.some((m) => m.emailedAt) || this.live.isOnline(readerId)) continue;
      const reader = readerId === b.userId ? b.user : b.listing.provider;
      items.push({
        bookingId: b.id,
        recipientId: readerId,
        recipient: toPerson(reader),
        sender: toPerson(first.sender),
        listing: b.listing.title,
        count: list.length,
        excerpt: first.body.length > 300 ? `${first.body.slice(0, 297)}...` : first.body,
        link: `${appUrl}/messages/${b.id}`,
      });
    }
    return { items };
  }

  /** The email went out: no other one for this conversation until the reader opens it. */
  async markEmailed(bookingId: number, recipientId: number) {
    const { count } = await this.prisma.message.updateMany({
      where: { bookingId, senderId: { not: recipientId }, readAt: null, emailedAt: null },
      data: { emailedAt: new Date(this.now()) },
    });
    return { emailed: count };
  }

  private async visible(user: User, bookingId: number) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId }, include: conversationInclude });
    if (!booking || !sideOf(booking, user.id)) throw new NotFoundException('Booking not found');
    return booking;
  }

  private limit(userId: number) {
    const now = this.now();
    const recent = (this.sent.get(userId) ?? []).filter((t) => t > now - SEND_LIMIT.perMs);
    if (recent.length >= SEND_LIMIT.count) throw new TooManyMessages();
    this.sent.set(userId, [...recent, now]);
  }
}
