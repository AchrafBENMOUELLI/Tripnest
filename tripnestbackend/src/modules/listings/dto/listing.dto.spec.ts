import { createListingSchema, listingQuerySchema } from './listing.dto.js';

describe('createListingSchema', () => {
  const stay = { type: 'STAY', title: 'Sea view room', description: 'A quiet room facing the sea.', price: 120, destinationId: 1 };

  it('fills the defaults', () => {
    const parsed = createListingSchema.parse(stay);
    expect(parsed.maxGuests).toBe(2);
    expect(parsed.imageUrls).toEqual([]);
  });

  it('only allows a duration on experiences', () => {
    expect(createListingSchema.safeParse({ ...stay, durationHours: 3 }).success).toBe(false);
    expect(createListingSchema.safeParse({ ...stay, type: 'EXPERIENCE', durationHours: 3 }).success).toBe(true);
  });

  it('refuses a free or negative price and non-http photo links', () => {
    expect(createListingSchema.safeParse({ ...stay, price: 0 }).success).toBe(false);
    expect(createListingSchema.safeParse({ ...stay, imageUrls: ['not a url'] }).success).toBe(false);
  });
});

describe('listingQuerySchema', () => {
  it('turns query strings into numbers and dates', () => {
    const q = listingQuerySchema.parse({ guests: '2', minPrice: '50', checkIn: '2027-04-10', checkOut: '2027-04-12' });
    expect(q).toMatchObject({ guests: 2, minPrice: 50, page: 1, pageSize: 12 });
    expect(q.checkIn).toBeInstanceOf(Date);
  });

  it('needs a check-in before the check-out', () => {
    expect(listingQuerySchema.safeParse({ checkOut: '2027-04-12' }).success).toBe(false);
    expect(listingQuerySchema.safeParse({ checkIn: '2027-04-12', checkOut: '2027-04-10' }).success).toBe(false);
  });

  it('caps the page size at 50', () => {
    expect(listingQuerySchema.safeParse({ pageSize: '500' }).success).toBe(false);
  });
});
