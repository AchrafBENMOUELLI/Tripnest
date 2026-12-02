export type SearchParams = Record<string, string | string[] | undefined>;

/** Listing search filters, as they appear in the /listings URL. */
export const listingFilterKeys = [
  "type",
  "q",
  "country",
  "destination",
  "checkIn",
  "checkOut",
  "guests",
  "minPrice",
  "maxPrice",
  "page",
] as const;
export type ListingFilters = Partial<Record<(typeof listingFilterKeys)[number], string>>;

export function readListingFilters(params: SearchParams): ListingFilters {
  const filters: ListingFilters = {};
  for (const key of listingFilterKeys) {
    const raw = params[key];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value) filters[key] = value;
  }
  return cleanDates(filters);
}

/** "/listings?..." with some filters changed; `undefined` removes one. Changing a filter goes back to page 1. */
export function listingsHref(filters: ListingFilters, changes: ListingFilters = {}) {
  const next: ListingFilters = { ...filters, page: undefined, ...changes };
  const qs = new URLSearchParams();
  for (const key of listingFilterKeys) {
    const value = next[key];
    if (value) qs.set(key, value);
  }
  const s = qs.toString();
  return s ? `/listings?${s}` : "/listings";
}

const isDay = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Drops dates the API would refuse (bad format, check-out without or before check-in). */
export function cleanDates(filters: ListingFilters): ListingFilters {
  const checkIn = isDay(filters.checkIn) ? filters.checkIn : undefined;
  const checkOut = checkIn && isDay(filters.checkOut) && filters.checkOut! > checkIn ? filters.checkOut : undefined;
  // Only keys with a value: an undefined key would become "checkIn=undefined" in a URL.
  const clean: ListingFilters = { ...filters };
  delete clean.checkIn;
  delete clean.checkOut;
  if (checkIn) clean.checkIn = checkIn;
  if (checkOut) clean.checkOut = checkOut;
  return clean;
}

/** "?checkIn=..&checkOut=..&guests=.." for a listing link, so its booking card starts with the searched trip. */
export function bookingQuery(filters: ListingFilters) {
  const qs = new URLSearchParams();
  for (const key of ["checkIn", "checkOut", "guests"] as const) if (filters[key]) qs.set(key, filters[key]!);
  const s = qs.toString();
  return s ? `?${s}` : "";
}
