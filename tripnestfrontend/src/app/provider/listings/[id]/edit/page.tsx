import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingForm } from "@/components/provider/listing-form";
import { PageHeader } from "@/components/workspace/page-header";
import { api } from "@/lib/api";
import { pageApi } from "@/lib/session";
import type { Destination, ProviderListing } from "@/types";
import { FormSkeleton } from "@/components/shared/skeletons";

export const metadata: Metadata = { title: "Edit listing" };

async function EditListingForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, destinations] = await Promise.all([
    // Hidden listings aren't public, so read it from the host's own list.
    pageApi<ProviderListing[]>("/listings/mine", `/provider/listings/${id}/edit`),
    api<Destination[]>("/destinations"),
  ]);
  const listing = mine.find((l) => String(l.id) === id);
  if (!listing) notFound();
  return (
    <>
      <PageHeader title={listing.title} description={listing.isActive ? "Active: visible in search." : "Hidden: not visible in search."} />
      <ListingForm listing={listing} destinations={destinations} />
    </>
  );
}

export default function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Suspense fallback={<FormSkeleton sections={3} fields={2} />}>
        <EditListingForm params={params} />
      </Suspense>
    </div>
  );
}
