import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { bookingSnapshotInclude, toBookingSnapshot } from './booking-snapshot.js';

export type BookingEvent = 'booking.created' | 'booking.paid' | 'booking.cancelled';
/** Why a booking was cancelled: by someone through the site, or by the "unpaid booking" workflow. */
export type CancelReason = 'cancelled' | 'unpaid';

const TIMEOUT_MS = 3000;

/**
 * Tells n8n what happened (N8N_WEBHOOK_URL), so its workflows can send the emails.
 * Off when the variable is empty (tests, CI). Never fails the request that triggered it:
 * n8n being down only logs a warning.
 */
@Injectable()
export class AutomationEventsService {
  private readonly logger = new Logger('Automation');

  constructor(private readonly prisma: PrismaService) {}

  /** Resolves once sent (or skipped); never rejects. Callers don't wait for it: `void events.booking(...)`. */
  async booking(event: BookingEvent, bookingId: number, extra: { reason?: CancelReason } = {}): Promise<void> {
    const url = process.env.N8N_WEBHOOK_URL;
    if (!url) return;
    try {
      const booking = await this.prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: bookingSnapshotInclude,
      });
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, occurredAt: new Date().toISOString(), ...extra, booking: toBookingSnapshot(booking) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) this.logger.warn(`n8n answered ${res.status} to ${event} for booking ${bookingId}`);
    } catch (e) {
      this.logger.warn(`Couldn't send ${event} for booking ${bookingId} to n8n: ${(e as Error).message}`);
    }
  }
}
