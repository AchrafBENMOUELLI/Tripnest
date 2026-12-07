import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { User } from '../auth/auth.types.js';
import { summarize, toCsv, yearsOf, type CsvLang, type Payment } from './earnings.js';

const cents = (amount: { mul(n: number): { toNumber(): number } } | null) => (amount ? Math.round(amount.mul(100).toNumber()) : 0);

/** A host's money: what was paid for their listings, minus what went back (rules in earnings.ts). */
@Injectable()
export class EarningsService {
  constructor(private readonly prisma: PrismaService) {}

  async earnings(user: User, year: number) {
    const payments = await this.payments(user.id);
    return { year, years: yearsOf(payments), currencies: summarize(payments, year) };
  }

  async csv(user: User, year: number, lang: CsvLang) {
    return toCsv(await this.payments(user.id), year, lang);
  }

  /** Every paid booking of the host's own listings (admins included: their own listings only). */
  private async payments(hostId: number): Promise<Payment[]> {
    const rows = await this.prisma.booking.findMany({
      where: { paidAt: { not: null }, listing: { providerId: hostId } },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        totalPrice: true,
        paidAt: true,
        refundAmount: true,
        cancelledAt: true,
        user: { select: { firstName: true, lastName: true } },
        listing: { select: { id: true, title: true, destination: { select: { country: { select: { currency: true } } } } } },
      },
    });
    return rows.map((b) => {
      const refunded = cents(b.refundAmount);
      return {
        bookingId: b.id,
        listingId: b.listing.id,
        listingTitle: b.listing.title,
        currency: b.listing.destination.country.currency,
        traveler: `${b.user.firstName} ${b.user.lastName}`,
        startDate: b.startDate,
        endDate: b.endDate,
        paidAt: b.paidAt!,
        paid: cents(b.totalPrice),
        // cancelledAt is set with the refund; a missing one (never expected) falls back to the payment date.
        refundedAt: refunded > 0 ? (b.cancelledAt ?? b.paidAt) : null,
        refunded,
      };
    });
  }
}
