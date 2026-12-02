import { findPlace, readGuests, readPrices, readSimpleDates, toListingFilters, type Place } from './search-interpreter.js';

/**
 * The model's answers below are real ones from llama3.2 (3B), invented values included:
 * whatever the model says, only what the sentence supports becomes a filter.
 */
const places: Place[] = [
  { name: 'Djerba', slug: 'djerba', region: 'Médenine', country: 'Tunisia', kind: 'destination' },
  { name: 'Tunis', slug: 'tunis', region: 'Tunis', country: 'Tunisia', kind: 'destination' },
  { name: 'Sidi Bou Said', slug: 'sidi-bou-said', region: 'Tunis', country: 'Tunisia', kind: 'destination' },
  { name: 'Marrakech', slug: 'marrakech', region: 'Marrakech-Safi', country: 'Morocco', kind: 'destination' },
  { name: 'Tunisia', slug: 'tunisia', kind: 'country' },
  { name: 'Morocco', slug: 'morocco', kind: 'country' },
];
const TODAY = '2026-12-02'; // a Wednesday

describe('toListingFilters', () => {
  it('drops the dates and minimum price the model invented', () => {
    const model = { type: 'STAY', place: 'Djerba', checkIn: '2026-12-03', checkOut: '2026-12-07', guests: 4, minPrice: 200, maxPrice: 200 };
    expect(toListingFilters(model, places, TODAY, 'a quiet beach house in Djerba for 4 people under 200 dinars')).toEqual({
      type: 'STAY',
      destination: 'djerba',
      guests: 4,
      maxPrice: 200,
    });
  });

  it('keeps the country the traveler named instead of a destination the model picked', () => {
    const model = { type: 'STAY', place: 'Djerba', checkIn: '2026-12-03', checkOut: '2026-12-06', guests: 2 };
    expect(toListingFilters(model, places, TODAY, 'cheap places in Tunisia')).toEqual({ type: 'STAY', country: 'tunisia' });
  });

  it('works out "next saturday" itself, and reads "with my wife" as 2 people', () => {
    const model = { type: 'EXPERIENCE', place: 'Marrakech', checkIn: '2026-12-04', checkOut: '', guests: 2 };
    expect(toListingFilters(model, places, TODAY, 'something fun to do in Marrakech next saturday with my wife')).toEqual({
      type: 'EXPERIENCE',
      destination: 'marrakech',
      checkIn: '2026-12-05',
      guests: 2,
    });
  });

  it('moves a date already past this year to next year', () => {
    const model = { type: 'STAY', place: 'Morocco', checkIn: '2026-05-10', checkOut: '2026-05-14', guests: 2 };
    expect(toListingFilters(model, places, TODAY, 'riad in morocco from 10 to 14 may for 2')).toEqual({
      type: 'STAY',
      country: 'morocco',
      checkIn: '2027-05-10',
      checkOut: '2027-05-14',
      guests: 2,
    });
  });

  it('searches an unknown place as text, so the results honestly say nothing matches', () => {
    expect(toListingFilters({ type: 'STAY', place: 'Paris' }, places, TODAY, 'a ski chalet in Paris')).toEqual({ type: 'STAY', q: 'Paris' });
  });

  it('ignores a place the sentence never mentions, and an answer that is not even an object', () => {
    expect(toListingFilters({ place: 'Djerba' }, places, TODAY, 'somewhere sunny')).toEqual({});
    expect(toListingFilters('nonsense', places, TODAY, 'anything')).toEqual({});
  });

  it('never takes "3 nights" for 3 people, even when the model does', () => {
    const model = { type: 'STAY', place: 'Sidi Bou Said', checkIn: '2026-06-20', checkOut: '2026-06-23', guests: 3 };
    expect(toListingFilters(model, places, TODAY, 'romantic stay in sidi bou said for 3 nights from 20 june')).toEqual({
      type: 'STAY',
      destination: 'sidi-bou-said',
      checkIn: '2027-06-20',
      checkOut: '2027-06-23',
    });
  });

  it('reads a month alone as its first day (today for the current month)', () => {
    expect(toListingFilters({ type: 'STAY' }, places, TODAY, 'villa for a family of 6 in august')).toMatchObject({ checkIn: '2027-08-01', guests: 6 });
    expect(toListingFilters({}, places, TODAY, 'something in december')).toEqual({ checkIn: TODAY });
    expect(toListingFilters({}, places, TODAY, 'may i find a riad')).toEqual({}); // "may" the verb
  });

  it('turns "3 nights" into a check-out, and gives experiences no check-out', () => {
    expect(toListingFilters({ type: 'STAY' }, places, TODAY, 'tunis this weekend 3 nights')).toMatchObject({ checkIn: '2026-12-04', checkOut: '2026-12-07' });
    expect(toListingFilters({ type: 'EXPERIENCE' }, places, TODAY, 'a food tour in tunis this weekend')).toEqual({
      type: 'EXPERIENCE',
      destination: 'tunis',
      checkIn: '2026-12-04',
    });
  });
});

describe('reading the sentence', () => {
  it('finds the longest place name and ignores accents and case', () => {
    expect(findPlace('a room in sidi bou said', places)?.slug).toBe('sidi-bou-said');
    expect(findPlace('tunis medina', places)?.slug).toBe('tunis');
    expect(findPlace('somewhere in tunisia', places)?.slug).toBe('tunisia');
  });

  it('counts people without mistaking nights or prices for them', () => {
    expect(readGuests('for 4')).toBe(4);
    expect(readGuests('three friends')).toBe(3);
    expect(readGuests('family of 5')).toBe(5);
    expect(readGuests('for 3 nights')).toBeUndefined();
    expect(readGuests('for 200 dinars')).toBeUndefined();
    expect(readGuests('just me')).toBe(1);
  });

  it('reads price limits', () => {
    expect(readPrices('under 150')).toEqual({ maxPrice: 150 });
    expect(readPrices('at least 80')).toEqual({ minPrice: 80 });
    expect(readPrices('between 100 and 300')).toEqual({ minPrice: 100, maxPrice: 300 });
    expect(readPrices('cheap')).toEqual({});
  });

  it('resolves tomorrow, the weekend and weekdays from today', () => {
    expect(readSimpleDates('tomorrow', TODAY)).toEqual({ checkIn: '2026-12-03' });
    expect(readSimpleDates('this weekend', TODAY)).toEqual({ checkIn: '2026-12-04', checkOut: '2026-12-06' });
    expect(readSimpleDates('on wednesday', TODAY)).toEqual({ checkIn: '2026-12-09' }); // today is Wednesday: next week's
  });
});
