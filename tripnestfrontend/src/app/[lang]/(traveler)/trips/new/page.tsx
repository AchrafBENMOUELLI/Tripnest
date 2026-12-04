import { Suspense } from "react";
import type { Metadata } from "next";
import { TripForm } from "@/components/trips/trip-form";
import { getMessages } from "@/i18n/server";
import { api } from "@/lib/api";
import type { Destination } from "@/types";
import { FormSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).trips.newTrip };
}

async function Form() {
  const destinations = await api<Destination[]>("/destinations");
  return <TripForm destinations={destinations} />;
}

export default async function NewTripPage() {
  const m = await getMessages();
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{m.trips.form.newTitle}</h1>
        <p className="text-muted-foreground">{m.trips.form.newText}</p>
      </div>
      <Suspense fallback={<FormSkeleton sections={1} fields={4} />}>
        <Form />
      </Suspense>
    </div>
  );
}
