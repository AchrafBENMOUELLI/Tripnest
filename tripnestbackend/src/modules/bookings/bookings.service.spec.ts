import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { AutomationEventsService } from '../automation/automation-events.service.js';
import type { MetricsService } from '../../observability/metrics.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import { BookingsService } from './bookings.service.js';

/**
 * Booking rules, with a fake database: prices, availability, capacity and ownership.
 * The real queries are covered by the feature tests in test/bookings.e2e-spec.ts.
 */
const traveler = { id: 3, role: 'TRAVELER', emailVerifiedAt: new Date() } as User;
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const stay = { id: 1, type: 'STAY', price: new Prisma.Decimal(190), weekendPrice: null, seasons: [], maxGuests: 4, providerId: 2 };
const experience = { id: 7, type: 'EXPERIENCE', price: new Prisma.Decimal(120), maxGuests: 6, providerId: 2 };

function setup(listing: object | null, { overlapping = 0, placesTaken = 0, closedDays = 0 } = {}) {
  const tx = {
    listing: { findFirst: vi.fn().mockResolvedValue(listing) },
    // Days the host closed in their calendar.
    listingBlock: { count: vi.fn().mockResolvedValue(closedDays) },
    trip: { findFirst: vi.fn() },
    booking: {
      count: vi.fn().mockResolvedValue(overlapping),
      aggregate: vi.fn().mockResolvedValue({ _sum: { guests: placesTaken } }),
      // Echo what would be saved, so the test can read the computed price.
      create: vi.fn().mockImplementation(({ data }) => Promise.resolve({ id: 42, ...data })),
    },
  };
  const prisma = { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
  const metrics = { bookingsCreated: { inc: vi.fn() }, bookingsPaid: { inc: vi.fn() }, bookingsCancelled: { inc: vi.fn() } };
  const events = { booking: vi.fn().mockResolvedValue(undefined) };
  const service = new BookingsService(
    prisma as unknown as PrismaService,
    metrics as unknown as MetricsService,
    events as unknown as AutomationEventsService,
    { booking: vi.fn().mockResolvedValue(undefined) } as unknown as NotificationsService,
  );
  return { service, tx, prisma, metrics, events };
}

describe('BookingsService.create', () => {
  it('prices a stay per night (3 nights x 190)', async () => {
    const { service } = setup(stay);
    const booking = await service.create(traveler, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-04'), guests: 2 });
    expect(Number(booking.totalPrice)).toBe(570);
    expect(booking.endDate).toEqual(day('2027-06-04'));
  });

  it('prices each night: Friday and Saturday at the weekend price, then a season', async () => {
    const summer = { name: 'Summer', startDate: day('2027-07-01'), endDate: day('2027-08-31'), price: new Prisma.Decimal(250) };
    const { service } = setup({ ...stay, weekendPrice: new Prisma.Decimal(220), seasons: [summer] });
    // Nights: Wed 06-23, Thu 06-24 (190), Fri 06-25, Sat 06-26 (220), Sun 06-27 to Wed 06-30 (190), Thu 07-01 (250).
    const booking = await service.create(traveler, { listingId: 1, startDate: day('2027-06-23'), endDate: day('2027-07-02'), guests: 2 });
    expect(Number(booking.totalPrice)).toBe(6 * 190 + 2 * 220 + 250);
  });

  it('prices an experience per person (2 x 120)', async () => {
    const { service } = setup(experience);
    const booking = await service.create(traveler, { listingId: 7, startDate: day('2027-06-01'), guests: 2 });
    expect(Number(booking.totalPrice)).toBe(240);
    expect(booking.endDate).toBeNull();
  });

  it('counts created bookings for the monitoring dashboard, and only successful ones', async () => {
    const ok = setup(experience);
    await ok.service.create(traveler, { listingId: 7, startDate: day('2027-06-01'), guests: 1 });
    expect(ok.metrics.bookingsCreated.inc).toHaveBeenCalledWith({ type: 'EXPERIENCE' });

    const full = setup(experience, { placesTaken: 6 });
    await expect(full.service.create(traveler, { listingId: 7, startDate: day('2027-06-01'), guests: 1 })).rejects.toThrow();
    expect(full.metrics.bookingsCreated.inc).not.toHaveBeenCalled();
  });

  it('tells n8n about a new booking once it is saved, and not when it is refused', async () => {
    const ok = setup(experience);
    await ok.service.create(traveler, { listingId: 7, startDate: day('2027-06-01'), guests: 1 });
    expect(ok.events.booking).toHaveBeenCalledWith('booking.created', 42);

    const full = setup(experience, { placesTaken: 6 });
    await expect(full.service.create(traveler, { listingId: 7, startDate: day('2027-06-01'), guests: 1 })).rejects.toThrow();
    expect(full.events.booking).not.toHaveBeenCalled();
  });

  it('runs in a serializable transaction (no double booking under concurrency)', async () => {
    const { service, prisma } = setup(stay);
    await service.create(traveler, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-02'), guests: 1 });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });

  it('refuses dates that overlap another booking', async () => {
    const { service, tx } = setup(stay, { overlapping: 1 });
    await expect(
      service.create(traveler, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-04'), guests: 2 }),
    ).rejects.toThrow(new ConflictException('These dates are not available'));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it('refuses a stay over days the host closed', async () => {
    const { service, tx } = setup(stay, { closedDays: 1 });
    await expect(
      service.create(traveler, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-04'), guests: 2 }),
    ).rejects.toThrow(new ConflictException('These dates are not available'));
    // Nights run from check-in up to check-out: a block starting on check-out day doesn't count.
    expect(tx.listingBlock.count).toHaveBeenCalledWith({
      where: { listingId: 1, startDate: { lt: day('2027-06-04') }, endDate: { gte: day('2027-06-01') } },
    });
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it('refuses an experience on a day the host closed', async () => {
    const { service, tx } = setup(experience, { closedDays: 1 });
    await expect(service.create(traveler, { listingId: 7, startDate: day('2027-06-01'), guests: 1 })).rejects.toThrow(
      new ConflictException('The host has closed this date'),
    );
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it('refuses an experience when not enough places are left', async () => {
    const { service } = setup(experience, { placesTaken: 5 });
    await expect(service.create(traveler, { listingId: 7, startDate: day('2027-06-01'), guests: 2 })).rejects.toThrow(
      new ConflictException('Only 1 place(s) left on this date'),
    );
  });

  it('requires a check-out date for stays', async () => {
    const { service } = setup(stay);
    await expect(service.create(traveler, { listingId: 1, startDate: day('2027-06-01'), guests: 1 })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuses more guests than the listing allows', async () => {
    const { service } = setup(stay);
    await expect(
      service.create(traveler, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-02'), guests: 5 }),
    ).rejects.toThrow(new BadRequestException('This listing allows at most 4 guests'));
  });

  it('refuses an account whose email is not confirmed yet, before reading anything', async () => {
    const { service, prisma } = setup(stay);
    await expect(
      service.create({ ...traveler, emailVerifiedAt: null }, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-02'), guests: 1 }),
    ).rejects.toThrow(new ForbiddenException('Confirm your email first: open the link we sent you, or ask for a new one.'));
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses booking your own listing', async () => {
    const { service } = setup(stay);
    const host = { id: 2, role: 'PROVIDER', emailVerifiedAt: new Date() } as User;
    await expect(
      service.create(host, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-02'), guests: 1 }),
    ).rejects.toThrow(new BadRequestException('You cannot book your own listing'));
  });

  it('answers 404 for an unknown or hidden listing', async () => {
    const { service } = setup(null);
    await expect(service.create(traveler, { listingId: 99, startDate: day('2027-06-01'), guests: 1 })).rejects.toThrow(
      NotFoundException,
    );
  });

  it("refuses a trip that isn't the traveler's", async () => {
    const { service, tx } = setup(stay);
    tx.trip.findFirst.mockResolvedValue(null);
    await expect(
      service.create(traveler, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-02'), guests: 1, tripId: 9 }),
    ).rejects.toThrow(new NotFoundException('Trip not found'));
  });

  it('turns a serialization failure into a friendly 409', async () => {
    const { service, prisma } = setup(stay);
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: 'test' }),
    );
    await expect(
      service.create(traveler, { listingId: 1, startDate: day('2027-06-01'), endDate: day('2027-06-02'), guests: 1 }),
    ).rejects.toThrow(new ConflictException('Someone booked at the same time, please try again'));
  });
});
