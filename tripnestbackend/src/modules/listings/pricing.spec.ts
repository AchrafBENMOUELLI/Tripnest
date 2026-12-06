import { Prisma } from '../../generated/prisma/client.js';
import { priceNight, priceStay, type PriceRules } from './pricing.js';

/** Stay prices night by night: seasons, then weekends (Friday and Saturday nights), then the normal price. */
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const dec = (n: number) => new Prisma.Decimal(n);
const summer = { name: 'Summer', startDate: day('2027-07-01'), endDate: day('2027-08-31'), price: dec(160) };
const rules = (over: Partial<PriceRules> = {}): PriceRules => ({ price: dec(100), weekendPrice: dec(130), seasons: [], ...over });
const lines = (q: ReturnType<typeof priceStay>) =>
  q.lines.map((l) => ({ kind: l.kind, season: l.season, nights: l.nights, price: Number(l.price), amount: Number(l.amount) }));

describe('priceStay', () => {
  it('weekdays only: the normal price (Mon 2027-06-07 to Thu 06-10)', () => {
    const q = priceStay(rules(), day('2027-06-07'), day('2027-06-10'));
    expect(q.nights).toBe(3);
    expect(lines(q)).toEqual([{ kind: 'base', season: null, nights: 3, price: 100, amount: 300 }]);
    expect(Number(q.total)).toBe(300);
  });

  it('Thursday to Monday: Friday and Saturday nights at the weekend price', () => {
    // Nights: Thu 06-10, Fri 06-11, Sat 06-12, Sun 06-13.
    const q = priceStay(rules(), day('2027-06-10'), day('2027-06-14'));
    expect(lines(q)).toEqual([
      { kind: 'base', season: null, nights: 2, price: 100, amount: 200 },
      { kind: 'weekend', season: null, nights: 2, price: 130, amount: 260 },
    ]);
    expect(Number(q.total)).toBe(460);
  });

  it('no weekend price set: weekends cost the normal price', () => {
    const q = priceStay(rules({ weekendPrice: null }), day('2027-06-10'), day('2027-06-14'));
    expect(lines(q)).toEqual([{ kind: 'base', season: null, nights: 4, price: 100, amount: 400 }]);
  });

  it('a stay crossing into a season: the season nights get their own line', () => {
    // Nights: Tue 06-29, Wed 06-30 (normal), Thu 07-01, Fri 07-02 (summer).
    const q = priceStay(rules({ seasons: [summer] }), day('2027-06-29'), day('2027-07-03'));
    expect(lines(q)).toEqual([
      { kind: 'base', season: null, nights: 2, price: 100, amount: 200 },
      { kind: 'season', season: 'Summer', nights: 2, price: 160, amount: 320 },
    ]);
    expect(Number(q.total)).toBe(520);
  });

  it("a season beats the weekend price, and its last night is included", () => {
    expect(priceNight(rules({ seasons: [summer] }), day('2027-07-02'))).toMatchObject({ kind: 'season', season: 'Summer' }); // a Friday
    expect(priceNight(rules({ seasons: [summer] }), day('2027-08-31')).kind).toBe('season');
    expect(priceNight(rules({ seasons: [summer] }), day('2027-09-01')).kind).toBe('base'); // a Wednesday
  });

  it('keeps cents exact', () => {
    const q = priceStay(rules({ price: dec(99.9), weekendPrice: null }), day('2027-06-07'), day('2027-06-10'));
    expect(q.total.toString()).toBe('299.7');
  });
});
