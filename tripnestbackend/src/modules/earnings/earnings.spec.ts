import { csvCell, plainText, summarize, toCsv, yearsOf, type Payment } from './earnings.js';

/** Host earnings: a payment counts in the month it was paid, a refund in the month of the cancellation. */
const at = (iso: string) => new Date(iso);
let nextId = 1;
function payment(over: Partial<Payment> = {}): Payment {
  return {
    bookingId: nextId++,
    listingId: 1,
    listingTitle: 'Dar Fatma',
    currency: 'TND',
    traveler: 'Sami Traveler',
    startDate: at('2026-07-10T00:00:00Z'),
    endDate: at('2026-07-12T00:00:00Z'),
    paidAt: at('2026-03-15T10:00:00Z'),
    paid: 30000, // 300.00
    refundedAt: null,
    refunded: 0,
    ...over,
  };
}
const month = (result: ReturnType<typeof summarize>, m: number, currency = 'TND') =>
  result.find((c) => c.currency === currency)!.months[m - 1];

describe('summarize', () => {
  it('adds payments per month and per listing, in units', () => {
    const result = summarize(
      [payment(), payment({ paid: 12050 }), payment({ listingId: 2, listingTitle: 'Riad', paidAt: at('2026-05-01T00:00:00Z') })],
      2026,
    );
    expect(result).toHaveLength(1);
    expect(result[0].total).toEqual({ paid: 720.5, refunded: 0, kept: 720.5, bookings: 3 });
    expect(month(result, 3)).toEqual({ month: 3, paid: 420.5, refunded: 0, kept: 420.5, bookings: 2 });
    expect(month(result, 5).bookings).toBe(1);
    expect(result[0].months).toHaveLength(12);
    expect(result[0].listings.map((l) => [l.title, l.kept])).toEqual([
      ['Dar Fatma', 420.5],
      ['Riad', 300],
    ]);
  });

  it('a refund comes off in the month of the cancellation, not the month of the payment', () => {
    const result = summarize([payment({ refundedAt: at('2026-06-02T08:00:00Z'), refunded: 15000 })], 2026);
    expect(month(result, 3)).toMatchObject({ paid: 300, refunded: 0, kept: 300 });
    expect(month(result, 6)).toMatchObject({ paid: 0, refunded: 150, kept: -150, bookings: 0 });
    expect(result[0].total).toEqual({ paid: 300, refunded: 150, kept: 150, bookings: 1 });
  });

  it('a full refund leaves nothing kept; a cancellation with nothing back changes nothing', () => {
    const full = summarize([payment({ refundedAt: at('2026-03-20T00:00:00Z'), refunded: 30000 })], 2026);
    expect(full[0].total).toMatchObject({ paid: 300, refunded: 300, kept: 0 });
    const none = summarize([payment({ refundedAt: null, refunded: 0 })], 2026);
    expect(none[0].total.kept).toBe(300);
  });

  it('across a new year: paid in December counts in the old year, refunded in January in the new one', () => {
    const p = payment({ paidAt: at('2025-12-31T23:30:00Z'), refundedAt: at('2026-01-02T00:00:00Z'), refunded: 10000 });
    expect(summarize([p], 2025)[0].total).toEqual({ paid: 300, refunded: 0, kept: 300, bookings: 1 });
    expect(summarize([p], 2026)[0].total).toEqual({ paid: 0, refunded: 100, kept: -100, bookings: 0 });
    expect(summarize([p], 2026)[0].listings[0]).toMatchObject({ title: 'Dar Fatma', kept: -100, bookings: 0 });
    expect(summarize([p], 2024)).toEqual([]);
  });

  it('keeps currencies apart', () => {
    const result = summarize([payment(), payment({ listingId: 9, listingTitle: 'Riad Marrakech', currency: 'MAD', paid: 99900 })], 2026);
    expect(result.map((c) => [c.currency, c.total.kept])).toEqual([
      ['MAD', 999],
      ['TND', 300],
    ]);
  });

  it('adds cents without float drift', () => {
    const result = summarize(Array.from({ length: 10 }, () => payment({ paid: 10 })), 2026); // 10 x 0.10
    expect(result[0].total.paid).toBe(1);
  });
});

describe('yearsOf', () => {
  it('lists years with a payment or a refund, newest first', () => {
    expect(
      yearsOf([
        payment({ paidAt: at('2025-12-31T23:30:00Z'), refundedAt: at('2027-01-02T00:00:00Z'), refunded: 100 }),
        payment({ paidAt: at('2025-05-01T00:00:00Z') }),
        payment({ paidAt: at('2024-05-01T00:00:00Z'), refundedAt: at('2028-01-01T00:00:00Z'), refunded: 0 }), // nothing back
      ]),
    ).toEqual([2027, 2025, 2024]);
  });
});

describe('toCsv', () => {
  const rows = [
    payment({ bookingId: 7, paidAt: at('2026-04-01T00:00:00Z'), refundedAt: at('2026-05-01T00:00:00Z'), refunded: 5025 }),
    payment({ bookingId: 3, paidAt: at('2026-02-01T00:00:00Z'), endDate: null, listingTitle: 'Tour, "Sahara"' }),
    payment({ bookingId: 9, paidAt: at('2025-02-01T00:00:00Z') }), // another year
  ];

  it('one line per booking with money that year, oldest first, with a byte order mark', () => {
    const csv = toCsv(rows, 2026, 'en');
    expect(csv.startsWith('﻿Booking,Listing,Traveler,')).toBe(true);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines).toEqual([
      'Booking,Listing,Traveler,Arrival,Departure,Paid on,Paid,Refunded on,Refunded,Kept,Currency',
      '3,"Tour, ""Sahara""",Sami Traveler,2026-07-10,,2026-02-01,300.00,,0.00,300.00,TND',
      '7,Dar Fatma,Sami Traveler,2026-07-10,2026-07-12,2026-04-01,300.00,2026-05-01,50.25,249.75,TND',
    ]);
  });

  it('in French: ";" between columns and "," in numbers', () => {
    const lines = toCsv(rows, 2026, 'fr').slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe('Réservation;Annonce;Voyageur;Arrivée;Départ;Payée le;Payé;Remboursée le;Remboursé;Gardé;Devise');
    expect(lines[1]).toBe('3;"Tour, ""Sahara""";Sami Traveler;2026-07-10;;2026-02-01;300,00;;0,00;300,00;TND');
    expect(lines[2]).toContain(';50,25;249,75;TND');
  });

  it('a refund in a later year: only the refund shows in that year', () => {
    const p = payment({ bookingId: 4, paidAt: at('2025-12-30T00:00:00Z'), refundedAt: at('2026-01-03T00:00:00Z'), refunded: 30000 });
    const lines = toCsv([p], 2026, 'en').trimEnd().split('\r\n');
    expect(lines[1]).toBe('4,Dar Fatma,Sami Traveler,2026-07-10,2026-07-12,,0.00,2026-01-03,300.00,-300.00,TND');
  });

  it('only the header when nothing moved', () => {
    expect(toCsv(rows, 2030, 'ar').trimEnd().split('\r\n')).toHaveLength(1);
  });
});

describe('plainText and csvCell', () => {
  it('neutralizes text that a spreadsheet would run as a formula', () => {
    expect(csvCell(plainText('=HYPERLINK("x")'), ',')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(plainText('+216 20')).toBe("'+216 20");
    expect(plainText('-5')).toBe("'-5");
    expect(plainText('@me')).toBe("'@me");
    expect(plainText('Dar Fatma')).toBe('Dar Fatma');
  });

  it('a listing named like a formula is neutralized in the file, negative amounts are not', () => {
    const p = payment({
      bookingId: 5,
      listingTitle: '=1+1',
      paidAt: at('2025-12-30T00:00:00Z'),
      refundedAt: at('2026-01-03T00:00:00Z'),
      refunded: 100,
    });
    expect(toCsv([p], 2026, 'en').trimEnd().split('\r\n')[1]).toBe(
      "5,'=1+1,Sami Traveler,2026-07-10,2026-07-12,,0.00,2026-01-03,1.00,-1.00,TND",
    );
  });

  it('quotes the separator, quotes and line breaks', () => {
    expect(csvCell('a;b', ';')).toBe('"a;b"');
    expect(csvCell('a;b', ',')).toBe('a;b');
    expect(csvCell('two\nlines', ',')).toBe('"two\nlines"');
  });
});
