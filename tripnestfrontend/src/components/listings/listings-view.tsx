import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, SearchXIcon, XIcon } from "lucide-react";
import { ListingCard } from "@/components/shared/listing-card";
import { buttonVariants } from "@/components/ui/button";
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

const typeTabs = [
  { value: undefined, label: "All" },
  { value: "STAY", label: "Stays" },
  { value: "EXPERIENCE", label: "Experiences" },
] as const;

export async function ListingsView({ filters }: { filters: ListingFilters }) {
  const query = new URLSearchParams({ ...filters, pageSize: String(PAGE_SIZE) } as Record<string, string>);
  // Prices are compared in one currency only, so a price filter needs a country.
  if (!filters.country) {
    query.delete("minPrice");
    query.delete("maxPrice");
  }
  const [results, countries, destinations] = await Promise.all([
    tryApi<Paginated<ListingSummary>>(`/listings?${query}`),
    tryApi<Country[]>("/countries"),
    tryApi<Destination[]>("/destinations"),
  ]);

  const country = countries?.find((c) => c.slug === filters.country);
  const destination = destinations?.find((d) => d.slug === filters.destination);
  const place = destination?.name ?? country?.name;
  const what = filters.type === "STAY" ? "Stays" : filters.type === "EXPERIENCE" ? "Experiences" : "Stays and experiences";

  // Removable chips for each active filter.
  const chips: { label: string; href: string }[] = [];
  if (filters.q) chips.push({ label: `“${filters.q}”`, href: listingsHref(filters, { q: undefined }) });
  if (country) chips.push({ label: country.name, href: listingsHref(filters, { country: undefined, minPrice: undefined, maxPrice: undefined }) });
  if (destination) chips.push({ label: destination.name, href: listingsHref(filters, { destination: undefined }) });
  if (filters.checkIn) {
    chips.push({
      label: formatDays(filters.checkIn, filters.checkOut),
      href: listingsHref(filters, { checkIn: undefined, checkOut: undefined }),
    });
  }
  if (filters.guests) chips.push({ label: `${filters.guests}+ guests`, href: listingsHref(filters, { guests: undefined }) });
  if (country && (filters.minPrice || filters.maxPrice)) {
    const min = filters.minPrice ? formatPrice(filters.minPrice, country.currency) : null;
    const max = filters.maxPrice ? formatPrice(filters.maxPrice, country.currency) : null;
    chips.push({
      label: min && max ? `${min} – ${max}` : min ? `From ${min}` : `Up to ${max}`,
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
                in <em className="text-forest">{place}</em>
              </>
            ) : (
              filters.q && (
                <>
                  {" "}
                  for <em className="text-forest">“{filters.q}”</em>
                </>
              )
            )}
          </h1>
          {results && (
            <p className="text-muted-foreground" aria-live="polite">
              {results.total} {results.total === 1 ? "result" : "results"}
              {filters.checkIn && <> available {formatDays(filters.checkIn, filters.checkOut)}</>}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Listing type" className="flex gap-1 rounded-2xl bg-muted p-1">
            {typeTabs.map((tab) => {
              const active = filters.type === tab.value;
              return (
                <Link
                  key={tab.label}
                  href={listingsHref(filters, { type: tab.value })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center rounded-xl px-4 text-sm font-bold transition-colors",
                    active ? "bg-white text-forest shadow-sm" : "text-muted-foreground hover:text-ink",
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
          <ul aria-label="Active filters" className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <li key={chip.label}>
                <Link
                  href={chip.href}
                  className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-white pr-2.5 pl-3.5 text-sm font-semibold hover:border-forest"
                >
                  {chip.label}
                  <XIcon className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">Remove filter</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={listingsHref({ type: filters.type })} className="px-2 text-sm font-semibold text-forest hover:underline">
                Clear all
              </Link>
            </li>
          </ul>
        )}
      </header>

      <div className="grid items-start gap-10 lg:grid-cols-[300px_1fr]">
        <aside className="sticky top-24 hidden rounded-3xl bg-muted/60 p-5 lg:block">
          <h2 className="pb-4 text-lg font-bold">Filters</h2>
          {/* key: the form starts from the URL again after each search */}
          <FiltersForm key={JSON.stringify(filters)} {...formProps} idPrefix="sidebar" />
        </aside>

        <section aria-label="Results" className="flex flex-col gap-10">
          {!results ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              We couldn&apos;t load listings right now. Please try again in a moment.
            </p>
          ) : results.items.length === 0 ? (
            <EmptyState type={filters.type} />
          ) : (
            <>
              <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {results.items.map((l) => (
                  <ListingCard key={l.id} listing={l} query={bookingQuery(filters)} />
                ))}
              </div>
              <Pagination filters={filters} page={results.page} pageCount={Math.ceil(results.total / results.pageSize)} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function EmptyState({ type }: { type?: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
        <SearchXIcon className="size-6" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold">Nothing matches these filters</h2>
        <p className="text-muted-foreground">Try other dates, another place, fewer guests or a wider price range.</p>
      </div>
      <Link href={listingsHref({ type })} className={buttonVariants({ variant: "outline" })}>
        Clear filters
      </Link>
    </div>
  );
}

function Pagination({ filters, page, pageCount }: { filters: ListingFilters; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  const pageHref = (p: number) => listingsHref(filters, { page: p > 1 ? String(p) : undefined });
  const linkClass = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-3">
      {page > 1 ? (
        <Link href={pageHref(page - 1)} className={linkClass}>
          <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
          Previous
        </Link>
      ) : (
        <span className={cn(linkClass, "pointer-events-none opacity-40")} aria-hidden="true">
          <ChevronLeftIcon data-icon="inline-start" />
          Previous
        </span>
      )}
      <span className="text-sm font-semibold text-muted-foreground">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? (
        <Link href={pageHref(page + 1)} className={linkClass}>
          Next
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </Link>
      ) : (
        <span className={cn(linkClass, "pointer-events-none opacity-40")} aria-hidden="true">
          Next
          <ChevronRightIcon data-icon="inline-end" />
        </span>
      )}
    </nav>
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
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <Skeleton className="aspect-square rounded-2xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
