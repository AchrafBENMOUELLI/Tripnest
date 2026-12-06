import { createBookingSchema } from './booking.dto.js';

describe('createBookingSchema', () => {
  const nextYear = new Date().getUTCFullYear() + 1;
  const ok = { listingId: 1, startDate: `${nextYear}-06-01`, endDate: `${nextYear}-06-04` };

  it('accepts a valid booking and turns dates into Date objects', () => {
    const parsed = createBookingSchema.parse(ok);
    expect(parsed.startDate).toBeInstanceOf(Date);
    expect(parsed.guests).toBe(1); // default
  });

  it('refuses a start date in the past', () => {
    expect(createBookingSchema.safeParse({ ...ok, startDate: '2020-01-01' }).success).toBe(false);
  });

  it('refuses an end date before the start date', () => {
    expect(createBookingSchema.safeParse({ ...ok, endDate: `${nextYear}-05-01` }).success).toBe(false);
  });

  it('refuses badly formatted dates and zero guests', () => {
    expect(createBookingSchema.safeParse({ ...ok, startDate: '01/06/2027' }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...ok, guests: 0 }).success).toBe(false);
  });

  it('refuses a stay longer than 365 nights', () => {
    expect(createBookingSchema.safeParse({ ...ok, endDate: `${nextYear + 1}-06-02` }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...ok, endDate: `${nextYear + 1}-05-31` }).success).toBe(true);
  });
});
