import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CountryForm, DestinationForm } from "@/components/admin/place-forms";
import { PageHeader } from "@/components/workspace/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { CountryWithCount, Destination } from "@/types";

export const metadata: Metadata = { title: "Countries & places" };

async function Places() {
  const [countries, destinations] = await Promise.all([api<CountryWithCount[]>("/countries"), api<Destination[]>("/destinations")]);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_400px]">
      <section aria-labelledby="current" className="flex flex-col gap-4">
        <h2 id="current" className="text-xl font-extrabold">
          On TripNest now
        </h2>
        {countries.map((c) => {
          const list = destinations.filter((d) => d.country.id === c.id);
          return (
            <div key={c.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold">
                  {c.name} <span className="text-sm font-semibold text-muted-foreground">{c.code}</span>
                </h3>
                <span className="text-sm text-muted-foreground">Prices in {c.currency}</span>
              </div>
              {list.length ? (
                <ul className="flex flex-wrap gap-2">
                  {list.map((d) => (
                    <li key={d.id}>
                      <Link href={`/destinations/${d.slug}`} className="flex h-9 items-center gap-1.5 rounded-full bg-muted px-3.5 text-sm font-semibold hover:bg-mint hover:text-forest">
                        {d.name}
                        <span className="text-muted-foreground">{d._count?.listings ?? 0}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No destinations yet. Add one on the right.</p>
              )}
            </div>
          );
        })}
      </section>
      <div className="flex flex-col gap-6">
        <section aria-labelledby="add-country" className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-5">
          <h2 id="add-country" className="text-xl font-extrabold">
            Add a country
          </h2>
          <CountryForm />
        </section>
        <section aria-labelledby="add-destination" className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-5">
          <h2 id="add-destination" className="text-xl font-extrabold">
            Add a destination
          </h2>
          <DestinationForm countries={countries} />
        </section>
      </div>
    </div>
  );
}

export default function AdminPlacesPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Countries & places" description="Add a country with its currency, then its destinations. Hosts can list there right away." />
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <Places />
      </Suspense>
    </div>
  );
}
