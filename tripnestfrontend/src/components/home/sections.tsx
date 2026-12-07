import { CountryCard } from "@/components/shared/country-card";
import { DestinationCard } from "@/components/shared/destination-card";
import { ListingCard } from "@/components/shared/listing-card";
import { ListingCardSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n/server";
import { tryApi } from "@/lib/api";
import type { CountryWithCount, Destination, ListingSummary, Paginated } from "@/types";

async function Unavailable({ what }: { what: "countries" | "destinations" | "stays" | "experiences" }) {
  const t = (await getMessages()).home.unavailable;
  return <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">{t[what]}</p>;
}

// ---- Countries ----

export async function CountriesGrid() {
  const countries = await tryApi<CountryWithCount[]>("/countries");
  if (!countries) return <Unavailable what="countries" />;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {countries.map((c) => (
        <CountryCard key={c.id} country={c} />
      ))}
    </div>
  );
}

export function CountriesGridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-20 rounded-2xl" />
      ))}
    </div>
  );
}

// ---- Destinations ----

export async function DestinationsRow() {
  const destinations = await tryApi<Destination[]>("/destinations");
  if (!destinations) return <Unavailable what="destinations" />;
  const popular = [...destinations]
    .sort((a, b) => (b._count?.listings ?? 0) - (a._count?.listings ?? 0))
    .slice(0, 6);
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {popular.map((d) => (
        <DestinationCard key={d.id} destination={d} />
      ))}
    </div>
  );
}

export function DestinationsRowSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="aspect-[4/5] rounded-2xl" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

// ---- Listings ----

export async function ListingsGrid({ type }: { type: "STAY" | "EXPERIENCE" }) {
  const page = await tryApi<Paginated<ListingSummary>>(`/listings?type=${type}&pageSize=4`);
  if (!page) return <Unavailable what={type === "STAY" ? "stays" : "experiences"} />;
  return (
    <div className="relative -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
      {page.items.map((l) => (
        <div key={l.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
          <ListingCard listing={l} />
        </div>
      ))}
    </div>
  );
}

export function ListingsGridSkeleton() {
  return (
    <div role="status" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={i > 0 ? "hidden sm:block" : undefined}>
          <ListingCardSkeleton />
        </div>
      ))}
    </div>
  );
}
