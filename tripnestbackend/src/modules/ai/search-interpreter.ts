/**
 * Turning "a quiet beach house in Djerba for 4 under 200 dinars" into listing filters.
 *
 * The model is small (it runs for free on this machine), and small models invent values: dates nobody
 * gave, a destination when the traveler said a country. So the model only proposes; this file decides:
 * - what plain code reads reliably comes from the sentence itself: places, people, prices, simple dates;
 * - the model fills the fuzzy rest (stay or activity, "10 to 14 May"), and each of its values is kept only
 *   if the sentence actually talks about it.
 */

export type Place = { name: string; slug: string; region?: string; kind: 'destination' | 'country'; country?: string };

/** The filters of GET /listings that a sentence can set (the same names as in the site's URLs). */
export type ListingFilters = {
  type?: 'STAY' | 'EXPERIENCE';
  destination?: string;
  country?: string;
  q?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  minPrice?: number;
  maxPrice?: number;
};

/**
 * What the model must answer. Empty values ("", 0, "ANY") mean "not mentioned": small models follow
 * that more reliably than optional or null fields.
 */
export const searchSchema = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['STAY', 'EXPERIENCE', 'ANY'] },
    place: { type: 'string' },
    checkIn: { type: 'string' },
    checkOut: { type: 'string' },
    guests: { type: 'integer' },
  },
  required: ['type', 'place', 'checkIn', 'checkOut', 'guests'],
} as const;

export function searchPrompt(places: Place[], today: string) {
  const list = places
    .map((p) => (p.kind === 'country' ? `- ${p.name} (country)` : `- ${p.name} (${p.region}, ${p.country})`))
    .join('\n');
  return `You turn a traveler's search on TripNest, a site for stays and experiences, into search filters.
Today is ${weekdayOf(today)} ${today}.

Fill in only what the traveler actually wrote. Never guess: use the empty value instead.
- type: STAY for a place to sleep (house, room, riad, hotel, apartment, villa, camp, nights).
  EXPERIENCE for an activity (tour, visit, class, workshop, walk, food). ANY if unclear.
- place: the place they named, written as in the list below when it is one of them. "" if none.
- checkIn / checkOut: YYYY-MM-DD, never before today. "" if they gave no date.
- guests: how many people. 0 if not said.

Examples (today is 2026-12-02):
"cheap places in Tunisia" -> {"type":"ANY","place":"Tunisia","checkIn":"","checkOut":"","guests":0}
"a riad for 2 from 10 to 14 May" -> {"type":"STAY","place":"","checkIn":"2027-05-10","checkOut":"2027-05-14","guests":2}
"cooking class in Tunis" -> {"type":"EXPERIENCE","place":"Tunis","checkIn":"","checkOut":"","guests":0}

Places on TripNest:
${list}`;
}

// ---------- Reading the sentence with plain code ----------

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, ' ')
    .trim();
const hasWords = (text: string, words: string) => ` ${text} `.includes(` ${words} `);

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
const NUMBER = `(\\d{1,2}|${Object.keys(NUMBER_WORDS).join('|')})`;
const toNumber = (s: string) => NUMBER_WORDS[s] ?? Number(s);

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const DAY_MS = 86_400_000;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const weekdayOf = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()].replace(/^./, (c) => c.toUpperCase());
/** The next given weekday after today (a week later when today is that day). */
const nextWeekday = (today: string, weekday: number) => addDays(today, (weekday - new Date(`${today}T00:00:00Z`).getUTCDay() + 7) % 7 || 7);

/** The place named in the sentence, longest name first ("Sidi Bou Said" before "Said"), destinations before countries. */
export function findPlace(text: string, places: Place[]): Place | undefined {
  const byLength = [...places].sort((a, b) => b.name.length - a.name.length || (a.kind === 'destination' ? -1 : 1));
  return byLength.find((p) => hasWords(text, normalize(p.name)) || hasWords(text, p.slug.replace(/-/g, ' ')));
}

/** Words after a number that make it a duration or an amount, not people. */
const NOT_PEOPLE = '(nights?|days?|weeks?|hours?|dinars?|dirhams?|euros?|tnd|mad|eur)';

/** Whether the model's guest count is a number the sentence uses for people (not "3 nights" or "200 dinars"). */
function isPeopleCount(text: string, n: unknown): n is number {
  if (!Number.isInteger(n) || (n as number) <= 0) return false;
  const word = Object.keys(NUMBER_WORDS).find((w) => NUMBER_WORDS[w] === n);
  return [String(n), word].some(
    (form) => form && hasWords(text, form) && !new RegExp(`\\b${form} ${NOT_PEOPLE}\\b`).test(text),
  );
}

/** "for 4", "4 people", "family of 5", "with my wife" (2), "alone" (1). */
export function readGuests(text: string): number | undefined {
  const counted = new RegExp(`\\b${NUMBER} (people|persons|person|guests|adults|travellers|travelers|friends|of us|pax)\\b`).exec(text);
  const forN = new RegExp(`\\b(for|family of|group of) ${NUMBER}\\b(?! ${NOT_PEOPLE})`).exec(text);
  const n = counted ? toNumber(counted[1]) : forN ? toNumber(forN[2]) : undefined;
  if (n) return n;
  if (/\b(couple|my (wife|husband|partner|girlfriend|boyfriend)|the two of us|both of us)\b/.test(text)) return 2;
  if (/\b(alone|solo|by myself|just me)\b/.test(text)) return 1;
  return undefined;
}

/** "under 200", "max 150", "between 100 and 300", "at least 80". */
export function readPrices(text: string): { minPrice?: number; maxPrice?: number } {
  const between = /\bbetween (\d+) (and|to) (\d+)\b/.exec(text) ?? /\b(\d+) (to|-) (\d+) (dinars?|dirhams?|euros?|tnd|mad|eur)\b/.exec(text);
  if (between) return { minPrice: Number(between[1]), maxPrice: Number(between[3]) };
  const max = /\b(under|below|less than|max|maximum|up to|at most|no more than|cheaper than) (\d+)\b/.exec(text);
  const min = /\b(over|above|more than|at least|min|minimum) (\d+)\b/.exec(text);
  return { ...(min && { minPrice: Number(min[2]) }), ...(max && { maxPrice: Number(max[2]) }) };
}

/** Dates plain code is sure about: today, tomorrow, the weekend, a weekday. */
export function readSimpleDates(text: string, today: string): { checkIn?: string; checkOut?: string } {
  if (/\b(tonight|today)\b/.test(text)) return { checkIn: today };
  if (/\btomorrow\b/.test(text)) return { checkIn: addDays(today, 1) };
  if (/\bweekend\b/.test(text)) {
    const friday = nextWeekday(today, 5);
    return { checkIn: friday, checkOut: addDays(friday, 2) };
  }
  const weekday = WEEKDAYS.findIndex((d) => hasWords(text, d));
  if (weekday >= 0) return { checkIn: nextWeekday(today, weekday) };
  return {};
}

/** Whether the sentence gives a date the model may have read: a month, or a number like 10/05. */
const mentionsDate = (text: string) =>
  MONTHS.some((m) => new RegExp(`\\b${m}`).test(text)) || /\b\d{1,2}[/.]\d{1,2}\b|\b\d{4}-\d{2}-\d{2}\b|\b(christmas|new year|easter)\b/.test(text);

const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
/** A day already past this year probably means next year ("in May" said in December). */
function upcoming(day: string, today: string): string | undefined {
  if (day >= today) return day;
  const nextYear = `${Number(day.slice(0, 4)) + 1}${day.slice(4)}`;
  return nextYear >= today && isDay(nextYear) && Date.parse(nextYear) - Date.parse(today) < 366 * DAY_MS ? nextYear : undefined;
}

// ---------- Putting it together ----------

/** The filters for `query`, from the sentence itself and the model's answer (`raw`, whatever it contains). */
export function toListingFilters(raw: unknown, places: Place[], today: string, query: string): ListingFilters {
  const a = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = normalize(query);
  const filters: ListingFilters = {};

  if (a.type === 'STAY' || a.type === 'EXPERIENCE') filters.type = a.type;

  Object.assign(filters, placeFilter(text, places, a.place));

  // People: from the sentence; the model's number only if the sentence contains it.
  const guests = readGuests(text) ?? (isPeopleCount(text, a.guests) ? a.guests : undefined);
  if (guests && guests > 0 && guests <= 50) filters.guests = guests;

  Object.assign(filters, readPrices(text));
  if (filters.minPrice && filters.maxPrice && filters.minPrice > filters.maxPrice) delete filters.minPrice;

  const { checkIn, checkOut } = dateFilters(text, today, a);
  if (checkIn) {
    filters.checkIn = checkIn;
    if (checkOut && checkOut > checkIn && filters.type !== 'EXPERIENCE') filters.checkOut = checkOut;
  }

  return filters;
}

/**
 * A TripNest place named in the sentence; else the model's place if the sentence really says it,
 * searched as text (so "Paris" honestly finds nothing).
 */
function placeFilter(text: string, places: Place[], modelPlace: unknown): ListingFilters {
  const place = findPlace(text, places);
  if (place) return place.kind === 'destination' ? { destination: place.slug } : { country: place.slug };
  const named = typeof modelPlace === 'string' ? modelPlace.trim() : '';
  return named && hasWords(text, normalize(named)) ? { q: named.slice(0, 100) } : {};
}

/** Simple dates from the sentence; others from the model, only when the sentence gives a date. "3 nights" sets check-out. */
function dateFilters(text: string, today: string, a: Record<string, unknown>): { checkIn?: string; checkOut?: string } {
  let { checkIn, checkOut } = readSimpleDates(text, today);
  if (!checkIn && mentionsDate(text) && isDay(a.checkIn)) {
    checkIn = upcoming(a.checkIn, today);
    checkOut = checkIn && isDay(a.checkOut) ? upcoming(a.checkOut, today) : undefined;
  }
  checkIn ??= monthStart(text, today);
  const nights = new RegExp(`\\b${NUMBER} nights?\\b`).exec(text);
  if (checkIn && nights) checkOut = addDays(checkIn, toNumber(nights[1]));
  return { checkIn, checkOut };
}

/** "in august": the 1st of the next August (this year's if still ahead). */
function monthStart(text: string, today: string): string | undefined {
  const month = MONTHS.findIndex((m) => new RegExp(`\\b${m}[a-z]*\\b`).test(text) && (m !== 'may' || /\b(in|of|early|mid|end of) may\b/.test(text)));
  if (month < 0) return undefined;
  const first = `${today.slice(0, 4)}-${String(month + 1).padStart(2, '0')}-01`;
  // This month's 1st is already past: start today instead of a year later.
  return today.slice(5, 7) === first.slice(5, 7) ? today : upcoming(first, today);
}
