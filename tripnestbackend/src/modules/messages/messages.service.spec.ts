import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import { EMAIL_AFTER_MS } from './conversation-rules.js';
import type { LiveConnections } from './live-connections.js';
import { MessagesService, SEND_LIMIT, TooManyMessages } from './messages.service.js';

const NOW = Date.parse('2027-01-10T12:00:00Z');
const traveler = { id: 3 } as User;
const host = { id: 2 } as User;
const stranger = { id: 9 } as User;
const person = (id: number) => ({ id, firstName: `P${id}`, lastName: 'X', avatarUrl: null });
const booking = {
  id: 5, userId: 3, status: 'CONFIRMED', cancelledAt: null,
  startDate: new Date('2027-01-01T00:00:00Z'), endDate: new Date('2027-01-05T00:00:00Z'),
  user: person(3),
  listing: { id: 1, title: 'Riad', type: 'STAY', imageUrls: ['a.jpg'], providerId: 2, provider: person(2) },
};

function setup(found: unknown = booking) {
  const prisma = {
    booking: { findUnique: vi.fn().mockResolvedValue(found) },
    message: {
      create: vi.fn().mockImplementation(({ data }) => Promise.resolve({ id: 1, body: data.body, senderId: data.senderId, createdAt: new Date(NOW), readAt: null })),
      count: vi.fn().mockResolvedValue(4),
      updateMany: vi.fn().mockResolvedValue({ count: 2 }),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
  const live = { send: vi.fn(), isOnline: vi.fn().mockReturnValue(false) };
  const service = new MessagesService(prisma as unknown as PrismaService, live as unknown as LiveConnections);
  service.now = () => NOW;
  return { service, prisma, live };
}

describe('MessagesService.send', () => {
  it('saves the message, pushes it to both sides and the new unread count to the reader', async () => {
    const { service, prisma, live } = setup();
    const message = await service.send(traveler, 5, 'Where do I get the keys?');
    expect(prisma.message.create).toHaveBeenCalledWith(expect.objectContaining({ data: { bookingId: 5, senderId: 3, body: 'Where do I get the keys?' } }));
    expect(live.send).toHaveBeenCalledWith(3, 'message', { bookingId: 5, message });
    expect(live.send).toHaveBeenCalledWith(2, 'message', { bookingId: 5, message });
    expect(live.send).toHaveBeenCalledWith(2, 'unread', { count: 4 });
  });

  it("is a 404 for anyone who isn't the traveler or the host", async () => {
    const { service, prisma, live } = setup();
    await expect(service.send(stranger, 5, 'hi')).rejects.toThrow(NotFoundException);
    expect(prisma.message.create).not.toHaveBeenCalled();
    expect(live.send).not.toHaveBeenCalled();
  });

  it('refuses new messages 30 days after the stay', async () => {
    const { service } = setup({ ...booking, endDate: new Date('2026-12-01T00:00:00Z'), startDate: new Date('2026-11-28T00:00:00Z') });
    await expect(service.send(host, 5, 'hi')).rejects.toThrow(ConflictException);
  });

  it(`allows ${SEND_LIMIT.count} messages a minute, then 429`, async () => {
    const { service } = setup();
    for (let i = 0; i < SEND_LIMIT.count; i++) await service.send(traveler, 5, `m${i}`);
    await expect(service.send(traveler, 5, 'one more')).rejects.toThrow(TooManyMessages);
    // Someone else isn't slowed down
    await expect(service.send(host, 5, 'hello')).resolves.toBeDefined();
  });
});

describe('MessagesService.markRead', () => {
  it("marks only the other person's messages, and tells them (\"Seen\")", async () => {
    const { service, prisma, live } = setup();
    await expect(service.markRead(host, 5)).resolves.toEqual({ read: 2 });
    expect(prisma.message.updateMany).toHaveBeenCalledWith({ where: { bookingId: 5, senderId: { not: 2 }, readAt: null }, data: { readAt: new Date(NOW) } });
    expect(live.send).toHaveBeenCalledWith(3, 'read', { bookingId: 5, readAt: new Date(NOW) });
  });

  it('tells nobody when there was nothing new', async () => {
    const { service, prisma, live } = setup();
    prisma.message.updateMany.mockResolvedValue({ count: 0 });
    await service.markRead(host, 5);
    expect(live.send).not.toHaveBeenCalled();
  });
});

describe('MessagesService.dueEmails', () => {
  const emailPerson = (id: number) => ({ firstName: `P${id}`, lastName: 'X', email: `p${id}@test.tn` });
  const unread = (minutesAgo: number, extra: object = {}) => ({
    body: 'Where do I get the keys?',
    createdAt: new Date(NOW - minutesAgo * 60_000),
    emailedAt: null,
    senderId: 3,
    sender: emailPerson(3),
    booking: { id: 5, userId: 3, user: emailPerson(3), listing: { title: 'Riad', providerId: 2, provider: emailPerson(2) } },
    ...extra,
  });

  it('lists a conversation once its oldest unread message is 10 minutes old, for the other person', async () => {
    const { service, prisma } = setup();
    prisma.message.findMany.mockResolvedValue([unread(12), unread(1)]);
    const { items } = await service.dueEmails();
    expect(items).toEqual([
      expect.objectContaining({ bookingId: 5, recipientId: 2, count: 2, listing: 'Riad', recipient: expect.objectContaining({ email: 'p2@test.tn' }) }),
    ]);
    expect(items[0].link).toMatch(/\/messages\/5$/);
  });

  it('waits the full 10 minutes', async () => {
    const { service, prisma } = setup();
    prisma.message.findMany.mockResolvedValue([unread(EMAIL_AFTER_MS / 60_000 - 1)]);
    expect((await service.dueEmails()).items).toEqual([]);
  });

  it('skips a reader who is on the site, and a conversation already emailed until it is read', async () => {
    const { service, prisma, live } = setup();
    prisma.message.findMany.mockResolvedValue([unread(30)]);
    live.isOnline.mockReturnValue(true);
    expect((await service.dueEmails()).items).toEqual([]);

    live.isOnline.mockReturnValue(false);
    prisma.message.findMany.mockResolvedValue([unread(30, { emailedAt: new Date(NOW - 15 * 60_000) }), unread(12)]);
    expect((await service.dueEmails()).items).toEqual([]);
  });
});
