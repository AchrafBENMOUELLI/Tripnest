export type SearchParams = Record<string, string | string[] | undefined>;

/** Listing search filters, as they appear in the /listings URL. */
export const listingFilterKeys = ["type", "q", "country", "destination", "guests", "minPrice", "maxPrice", "page"] as const;
export type ListingFilters = Partial<Record<(typeof listingFilterKeys)[number], string>>;

export function readListingFilters(params: SearchParams): ListingFilters {
  const filters: ListingFilters = {};
  for (const key of listingFilterKeys) {
    const raw = params[key];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value) filters[key] = value;
  }
  return filters;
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
