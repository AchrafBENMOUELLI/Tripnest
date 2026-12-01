import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { DestinationCard } from "@/components/shared/destination-card";
import { Skeleton } from "@/components/ui/skeleton";
import { tryApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CountryWithCount, Destination } from "@/types";

export const metadata: Metadata = {
  title: "Destinations",
  description: "Every destination on TripNest, country by country.",
};

async function DestinationsByCountry({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  const { country: selected } = await searchParams;
  const [countries, destinations] = await Promise.all([
    tryApi<CountryWithCount[]>("/countries"),
    tryApi<Destination[]>("/destinations"),
  ]);
  if (!countries || !destinations) {
    return <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">We couldn&apos;t load destinations right now. Please try again in a moment.</p>;
  }
  const current = countries.find((c) => c.slug === selected);
  const shown = current ? [current] : countries;

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">
          Destinations{current && <> in <em className="text-forest">{current.name}</em></>}
        </h1>
        {countries.length > 1 && (
          <nav aria-label="Countries" className="flex flex-wrap gap-2">
            {[{ slug: undefined, name: "All countries" }, ...countries].map((c) => {
              const active = c.slug === current?.slug;
              return (
                <Link
                  key={c.name}
                  href={c.slug ? `/destinations?country=${c.slug}` : "/destinations"}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
                    active ? "border-forest bg-mint text-forest" : "border-border bg-white hover:border-forest",
                  )}
                >
                  {c.name}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      {shown.map((c) => {
        const list = destinations.filter((d) => d.country.id === c.id);
        return (
          <section key={c.id} aria-labelledby={`country-${c.slug}`} className="flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id={`country-${c.slug}`} className="text-2xl font-extrabold tracking-[-0.02em] sm:text-[32px]">
                  {c.name}
                </h2>
                <p className="text-muted-foreground">
                  {list.length} {list.length === 1 ? "destination" : "destinations"} · prices in {c.currency}
                </p>
              </div>
              <Link href={`/listings?country=${c.slug}`} className="text-[15px] font-semibold text-forest hover:underline">
                Everything in {c.name} →
              </Link>
            </div>
            {list.length ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {list.map((d) => (
                  <DestinationCard key={d.id} destination={d} />
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">Destinations coming soon.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function DestinationsPage({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="flex flex-col gap-8">
            <Skeleton className="h-12 w-72" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="aspect-[4/5] rounded-2xl" />
              ))}
            </div>
          </div>
        }
      >
        <DestinationsByCountry searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
