import { Suspense } from "react";
import type { Metadata } from "next";
import { CountryForm, DestinationForm } from "@/components/admin/place-forms";
import { CountryHeader, DestinationRow } from "@/components/admin/place-items";
import { PageHeader } from "@/components/workspace/page-header";
import { api } from "@/lib/api";
import type { CountryWithCount, Destination } from "@/types";
import { FormSkeleton, RowsSkeleton } from "@/components/shared/skeletons";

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
            <div key={c.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-white p-5">
              <CountryHeader country={c} destinationCount={list.length} />
              {list.length ? (
                <ul className="flex flex-col divide-y divide-border border-t border-border">
                  {list.map((d) => (
                    <DestinationRow key={d.id} destination={d} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No destinations yet. Add one on the right, or delete this country.</p>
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
      <PageHeader title="Countries & places" description="Add, edit or remove countries and destinations. A destination with listings, or a country with destinations, can't be deleted." />
      <Suspense
        fallback={
          <div className="grid items-start gap-6 xl:grid-cols-[1fr_400px]">
            <RowsSkeleton rows={3} thumb="none" label="Loading places" />
            <FormSkeleton sections={1} fields={3} />
          </div>
        }
      >
        <Places />
      </Suspense>
    </div>
  );
}
