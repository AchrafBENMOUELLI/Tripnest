import Link from "next/link";
import { SearchXIcon, XIcon } from "lucide-react";
import { ListingCard } from "@/components/shared/listing-card";
import { ResultsMap } from "@/components/map/results-map";
import { getMessages } from "@/i18n/server";
import { buttonVariants } from "@/components/ui/button";
import { Pagination } from "@/components/shared/pagination";
import { ListingGridSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { tryApi } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { bookingQuery, listingsHref, type ListingFilters } from "@/lib/search-params";
import { formatDays } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Country, Destination, ListingSummary, Paginated } from "@/types";
import { FiltersForm } from "./filters-form";
import { MobileFilters } from "./mobile-filters";

const PAGE_SIZE = 12;

export async function ListingsView({ filters }: { filters: ListingFilters }) {
  // Only filters with a value (an undefined one would be sent as the text "undefined").
  const query = new URLSearchParams({ pageSize: String(PAGE_SIZE) });
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  // Prices are compared in one currency only, so a price filter needs a country.
  if (!filters.country) {
    query.delete("minPrice");
    query.delete("maxPrice");
  }
  const [results, countries, destinations, m] = await Promise.all([
    tryApi<Paginated<ListingSummary>>(`/listings?${query}`),
    tryApi<Country[]>("/countries"),
    tryApi<Destination[]>("/destinations"),
    getMessages(),
  ]);
  const typeTabs = [
    { value: undefined, label: m.search.all },
    { value: "STAY", label: m.nav.stays },
    { value: "EXPERIENCE", label: m.nav.experiences },
  ] as const;
  const price$ = (amount: string, currency: string) => formatPrice(amount, currency, m.locale);
  const days$ = (start: string, end?: string) => formatDays(start, end, m.locale);
  /** Pins for the results the hosts placed on the map. */
  const mapPoints = (items: ListingSummary[]) =>
    items
      .filter((l) => l.latitude !== null && l.longitude !== null)
      .map((l) => ({
        id: l.id,
        title: l.title,
        latitude: l.latitude!,
        longitude: l.longitude!,
        label: price$(l.price, l.destination.country.currency),
        href: `/listings/${l.id}${bookingQuery(filters)}`,
      }));

  const country = countries?.find((c) => c.slug === filters.country);
  const destination = destinations?.find((d) => d.slug === filters.destination);
  const place = destination?.name ?? country?.name;
  const what = filters.type === "STAY" ? m.nav.stays : filters.type === "EXPERIENCE" ? m.nav.experiences : m.search.staysAndExperiences;

  // Removable chips for each active filter.
  const chips: { label: string; href: string }[] = [];
  if (filters.q) chips.push({ label: `“${filters.q}”`, href: listingsHref(filters, { q: undefined }) });
  if (country) chips.push({ label: country.name, href: listingsHref(filters, { country: undefined, minPrice: undefined, maxPrice: undefined }) });
  if (destination) chips.push({ label: destination.name, href: listingsHref(filters, { destination: undefined }) });
  if (filters.checkIn) {
    chips.push({
      label: days$(filters.checkIn, filters.checkOut),
      href: listingsHref(filters, { checkIn: undefined, checkOut: undefined }),
    });
  }
  if (filters.guests) chips.push({ label: m.search.guestsPlus(filters.guests), href: listingsHref(filters, { guests: undefined }) });
  if (country && (filters.minPrice || filters.maxPrice)) {
    const min = filters.minPrice ? price$(filters.minPrice, country.currency) : null;
    const max = filters.maxPrice ? price$(filters.maxPrice, country.currency) : null;
    chips.push({
      label: min && max ? `${min} – ${max}` : min ? m.search.from(min) : m.search.upTo(max!),
      href: listingsHref(filters, { minPrice: undefined, maxPrice: undefined }),
    });
  }

  const formProps = { filters, countries: countries ?? [], destinations: destinations ?? [] };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">
            {what}
            {place ? (
              <>
                {" "}
                {m.search.inPlace} <em className="text-forest">{place}</em>
              </>
            ) : (
              filters.q && (
                <>
                  {" "}
                  {m.search.forQuery} <em className="text-forest">“{filters.q}”</em>
                </>
              )
            )}
          </h1>
          {results && (
            <p className="text-muted-foreground" aria-live="polite">
              {m.search.results(results.total)}
              {filters.checkIn && <> {m.search.available(days$(filters.checkIn, filters.checkOut))}</>}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label={m.search.listingType} className="flex flex-wrap gap-1 rounded-2xl bg-muted p-1">
            {typeTabs.map((tab) => {
              const active = filters.type === tab.value;
              return (
                <Link
                  key={tab.label}
                  href={listingsHref(filters, { type: tab.value })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center rounded-xl px-4 text-sm font-bold transition-colors",
                    active ? "bg-card text-forest shadow-sm" : "text-muted-foreground hover:text-ink",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
          <MobileFilters key={JSON.stringify(filters)} {...formProps} activeCount={chips.length} />
        </div>

        {chips.length > 0 && (
          <ul aria-label={m.search.activeFilters} className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <li key={chip.label}>
                <Link
                  href={chip.href}
                  className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card ps-3.5 pe-2.5 text-sm font-semibold hover:border-forest"
                >
                  {chip.label}
                  <XIcon className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">{m.search.removeFilter}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={listingsHref({ type: filters.type })} className="px-2 text-sm font-semibold text-forest hover:underline">
                {m.search.clearAll}
              </Link>
            </li>
          </ul>
        )}
      </header>

      <div className="grid items-start gap-10 lg:grid-cols-[300px_1fr]">
        <aside className="sticky top-24 hidden rounded-3xl bg-muted/60 p-5 lg:block">
          <h2 className="pb-4 text-lg font-bold">{m.search.filters}</h2>
          {/* key: the form starts from the URL again after each search */}
          <FiltersForm key={JSON.stringify(filters)} {...formProps} idPrefix="sidebar" />
        </aside>

        <section aria-label={m.search.resultsLabel} className="flex flex-col gap-10">
          {!results ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              {m.search.loadFailed}
            </p>
          ) : results.items.length === 0 ? (
            <EmptyState type={filters.type} />
          ) : (
            <>
              <ResultsMap points={mapPoints(results.items)} missing={results.items.filter((l) => l.latitude === null).length} />
              <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {results.items.map((l) => (
                  <ListingCard key={l.id} listing={l} query={bookingQuery(filters)} />
                ))}
              </div>
              <Pagination
                page={results.page}
                pageCount={Math.ceil(results.total / results.pageSize)}
                total={results.total}
                pageSize={results.pageSize}
                hrefFor={(n) => listingsHref(filters, { page: n > 1 ? String(n) : undefined })}
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

async function EmptyState({ type }: { type?: string }) {
  const m = await getMessages();
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
        <SearchXIcon className="size-6" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold">{m.search.emptyTitle}</h2>
        <p className="text-muted-foreground">{m.search.emptyText}</p>
      </div>
      <Link href={listingsHref({ type })} className={buttonVariants({ variant: "outline" })}>
        {m.search.clearFilters}
      </Link>
    </div>
  );
}

export function ListingsViewSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-12 w-2/3 max-w-md" />
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-12 w-72 rounded-2xl" />
      </div>
      <div className="grid items-start gap-10 lg:grid-cols-[300px_1fr]">
        <Skeleton className="hidden h-[480px] rounded-3xl lg:block" />
        <ListingGridSkeleton count={6} />
      </div>
    </div>
  );
}
