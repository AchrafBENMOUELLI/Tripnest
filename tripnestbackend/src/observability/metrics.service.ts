import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { collectDefaultMetrics, Counter, Histogram, Registry } from 'prom-client';

/**
 * Prometheus metrics for the API, read by Prometheus at GET /metrics.
 * Its own registry (not prom-client's global one), so each app instance (tests create
 * several) starts clean.
 */
@Injectable()
export class MetricsService implements OnModuleDestroy {
  readonly registry = new Registry();

  /** Every HTTP request: how long it took, by method, route pattern and status code. */
  readonly httpDuration = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Time to answer an HTTP request, in seconds',
    labelNames: ['method', 'route', 'status_code'] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [this.registry],
  });

  // Business numbers, shown on the Grafana dashboard.
  readonly bookingsCreated = new Counter({
    name: 'tripnest_bookings_created_total',
    help: 'Bookings created, by listing type',
    labelNames: ['type'] as const,
    registers: [this.registry],
  });
  readonly bookingsPaid = new Counter({
    name: 'tripnest_bookings_paid_total',
    help: 'Bookings paid (simulated payments)',
    registers: [this.registry],
  });
  readonly bookingsCancelled = new Counter({
    name: 'tripnest_bookings_cancelled_total',
    help: 'Bookings cancelled',
    registers: [this.registry],
  });
  readonly logins = new Counter({
    name: 'tripnest_logins_total',
    help: 'Sign-in attempts, by result',
    labelNames: ['result'] as const,
    registers: [this.registry],
  });

  constructor() {
    // CPU, memory, event loop lag, garbage collection... of the Node.js process.
    collectDefaultMetrics({ register: this.registry });

    // Start every labelled series at 0: a series that first appears at 1 makes Prometheus
    // miss that first event (increase() needs two samples), so dashboards would undercount.
    for (const type of ['STAY', 'EXPERIENCE']) this.bookingsCreated.inc({ type }, 0);
    for (const result of ['success', 'failure', 'blocked']) this.logins.inc({ result }, 0);
  }

  /**
   * Express middleware timing every request (401s and 404s included: they never reach interceptors).
   * The route label is the pattern ("/listings/:id"), never the raw URL, so the number of series stays small.
   */
  httpMiddleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (req.path === '/metrics') return next(); // Prometheus scraping itself
      const stop = this.httpDuration.startTimer();
      res.on('finish', () => {
        const route = (req.route as { path?: string } | undefined)?.path ?? 'unmatched';
        stop({ method: req.method, route, status_code: String(res.statusCode) });
      });
      next();
    };
  }

  onModuleDestroy() {
    this.registry.clear();
  }
}
