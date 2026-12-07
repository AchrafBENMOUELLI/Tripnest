import { Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

/** Who hears about what, with a fake database. Traveler 3 booked host 2's listing. */
const booking = {
  userId: 3,
  user: { firstName: 'Sami', lastName: 'Traveler' },
  listing: { id: 4, title: 'Oasis eco-lodge', providerId: 2, provider: { firstName: 'Karim' } },
};

function setup() {
  const prisma = {
    booking: { findUniqueOrThrow: vi.fn().mockResolvedValue(booking) },
    notification: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  return { service: new NotificationsService(prisma as unknown as PrismaService), prisma, warn };
}
const saved = (prisma: ReturnType<typeof setup>['prisma']) =>
  (prisma.notification.createMany.mock.calls[0]?.[0].data ?? []) as { userId: number; type: string; link: string }[];

afterEach(() => vi.restoreAllMocks());

describe('NotificationsService.booking', () => {
  it('tells the host about a new request, with the traveler and the listing', async () => {
    const { service, prisma } = setup();
    await service.booking('created', 12);
    expect(saved(prisma)).toEqual([
      { userId: 2, type: 'BOOKING_REQUESTED', data: { name: 'Sami Traveler', listingTitle: 'Oasis eco-lodge', side: 'host' }, link: '/provider/bookings' },
    ]);
  });

  it.each([
    ['the traveler cancels: only the host is told', 3, [2]],
    ['the host cancels: only the traveler is told', 2, [3]],
    ['an admin cancels: both are told', 1, [3, 2]],
  ])('%s', async (_, actorId, told) => {
    const { service, prisma } = setup();
    await service.booking('cancelled', 12, actorId);
    expect(saved(prisma).map((n) => n.userId)).toEqual(told);
    expect(saved(prisma).every((n) => n.type === 'BOOKING_CANCELLED')).toBe(true);
  });

  it('tells the traveler when an unpaid booking expires', async () => {
    const { service, prisma } = setup();
    await service.booking('expired', 12);
    expect(saved(prisma)).toMatchObject([{ userId: 3, type: 'BOOKING_EXPIRED', link: '/bookings' }]);
  });

  it('never throws: a failure only logs a warning', async () => {
    const { service, prisma, warn } = setup();
    prisma.booking.findUniqueOrThrow.mockRejectedValue(new Error('gone'));
    await expect(service.booking('paid', 12)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });
});

describe('NotificationsService.twoFactorChanged', () => {
  it('tells the user, and says when an admin turned it off', async () => {
    const { service, prisma } = setup();
    await service.twoFactorChanged(3, true);
    await service.twoFactorChanged(3, false, { byAdmin: true });
    const rows = prisma.notification.createMany.mock.calls.map((c) => c[0].data[0]);
    expect(rows).toEqual([
      { userId: 3, type: 'TWO_FACTOR_ON', data: {}, link: '/profile' },
      { userId: 3, type: 'TWO_FACTOR_OFF', data: { by: 'admin' }, link: '/profile' },
    ]);
  });
});
