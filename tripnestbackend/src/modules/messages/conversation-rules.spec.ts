import { closesAt, isOpen, otherId, sideOf } from './conversation-rules.js';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('closesAt', () => {
  it('is 30 days after check-out for a stay', () => {
    expect(closesAt({ status: 'CONFIRMED', startDate: d('2027-01-01'), endDate: d('2027-01-05'), cancelledAt: null })).toEqual(d('2027-02-04'));
  });

  it("is 30 days after the experience's day", () => {
    expect(closesAt({ status: 'PENDING', startDate: d('2027-01-01'), endDate: null, cancelledAt: null })).toEqual(d('2027-01-31'));
  });

  it('is 30 days after cancelling, even when the stay was months away', () => {
    expect(closesAt({ status: 'CANCELLED', startDate: d('2027-08-01'), endDate: d('2027-08-10'), cancelledAt: d('2027-01-10') })).toEqual(d('2027-02-09'));
  });

  it('stays open until that moment, then closes', () => {
    const b = { status: 'CONFIRMED', startDate: d('2027-01-01'), endDate: d('2027-01-05'), cancelledAt: null };
    expect(isOpen(b, new Date(d('2027-02-04').getTime() - 1))).toBe(true);
    expect(isOpen(b, d('2027-02-04'))).toBe(false);
  });
});

describe('sideOf / otherId', () => {
  const booking = { userId: 3, listing: { providerId: 2 } };
  it('knows the traveler and the host, and nobody else', () => {
    expect(sideOf(booking, 3)).toBe('traveler');
    expect(sideOf(booking, 2)).toBe('host');
    expect(sideOf(booking, 1)).toBeNull();
    expect([otherId(booking, 3), otherId(booking, 2)]).toEqual([2, 3]);
  });
});
