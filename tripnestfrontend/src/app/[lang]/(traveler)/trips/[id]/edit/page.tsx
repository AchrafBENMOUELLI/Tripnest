import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TripForm } from "@/components/trips/trip-form";
import { getMessages } from "@/i18n/server";
import { api, ApiError } from "@/lib/api";
import { pageApi } from "@/lib/session";
import type { Destination, Trip } from "@/types";
import { FormSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).trips.form.editTitle };
}

async function EditForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const [trip, destinations] = await Promise.all([
    pageApi<Trip>(`/trips/${id}`, `/trips/${id}/edit`).catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    api<Destination[]>("/destinations"),
  ]);
  return <TripForm trip={trip} destinations={destinations} />;
}

export default async function EditTripPage({ params }: { params: Promise<{ id: string }> }) {
  const m = await getMessages();
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{m.trips.form.editTitle}</h1>
      <Suspense fallback={<FormSkeleton sections={1} fields={4} />}>
        <EditForm params={params} />
      </Suspense>
    </div>
  );
}
