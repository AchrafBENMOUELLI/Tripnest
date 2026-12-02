import { Suspense } from "react";
import type { Metadata } from "next";
import { TripForm } from "@/components/trips/trip-form";
import { api } from "@/lib/api";
import type { Destination } from "@/types";
import { FormSkeleton } from "@/components/shared/skeletons";

export const metadata: Metadata = { title: "New trip" };

async function Form() {
  const destinations = await api<Destination[]>("/destinations");
  return <TripForm destinations={destinations} />;
}

export default function NewTripPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">Plan a trip</h1>
        <p className="text-muted-foreground">Name it and pick the dates. You can add bookings once it&apos;s created.</p>
      </div>
      <Suspense fallback={<FormSkeleton sections={1} fields={4} />}>
        <Form />
      </Suspense>
    </div>
  );
}
