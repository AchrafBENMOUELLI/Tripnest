import { Prisma } from '../../generated/prisma/client.js';
import { refundFor } from './refunds.js';

/** Cancellation policies: how much comes back, depending on the policy, the time left and who cancels. */
const at = (iso: string) => new Date(iso);
const checkIn = at('2027-05-14T00:00:00Z');
const paid = { paid: true, totalPrice: new Prisma.Decimal(600), checkIn, byTraveler: true };
const amount = (r: ReturnType<typeof refundFor>) => r.amount.toString();

describe('refundFor', () => {
  it('flexible: everything back up to 1 day before check-in, nothing after', () => {
    expect(amount(refundFor({ ...paid, policy: 'FLEXIBLE', now: at('2027-05-12T23:59:00Z') }))).toBe('600');
    const late = refundFor({ ...paid, policy: 'FLEXIBLE', now: at('2027-05-13T10:00:00Z') });
    expect(late).toMatchObject({ percent: 0, deadline: at('2027-05-13T00:00:00Z') });
    expect(amount(late)).toBe('0');
  });

  it('moderate: everything back up to 5 days before, then half', () => {
    expect(amount(refundFor({ ...paid, policy: 'MODERATE', now: at('2027-05-01T00:00:00Z') }))).toBe('600');
    expect(amount(refundFor({ ...paid, policy: 'MODERATE', now: at('2027-05-10T00:00:00Z') }))).toBe('300');
  });

  it('strict: half back up to 7 days before, then nothing', () => {
    expect(amount(refundFor({ ...paid, policy: 'STRICT', now: at('2027-05-01T00:00:00Z') }))).toBe('300');
    expect(amount(refundFor({ ...paid, policy: 'STRICT', now: at('2027-05-12T00:00:00Z') }))).toBe('0');
  });

  it('the deadline itself is already late', () => {
    expect(refundFor({ ...paid, policy: 'MODERATE', now: at('2027-05-09T00:00:00Z') }).percent).toBe(50);
    expect(refundFor({ ...paid, policy: 'MODERATE', now: at('2027-05-08T23:59:59Z') }).percent).toBe(100);
  });

  it('a host or an admin cancelling always refunds in full', () => {
    const r = refundFor({ ...paid, policy: 'STRICT', byTraveler: false, now: at('2027-05-13T12:00:00Z') });
    expect(r.percent).toBe(100);
    expect(amount(r)).toBe('600');
  });

  it('nothing paid, nothing to refund', () => {
    expect(amount(refundFor({ ...paid, paid: false, policy: 'FLEXIBLE', now: at('2027-05-01T00:00:00Z') }))).toBe('0');
  });

  it('keeps cents exact when halving', () => {
    const r = refundFor({ ...paid, totalPrice: new Prisma.Decimal('199.99'), policy: 'MODERATE', now: at('2027-05-12T00:00:00Z') });
    expect(amount(r)).toBe('100'); // 99.995 rounds half up
  });
});
