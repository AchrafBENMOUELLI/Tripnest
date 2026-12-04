import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingForm } from "@/components/provider/listing-form";
import { PageHeader } from "@/components/workspace/page-header";
import { getMessages } from "@/i18n/server";
import { api } from "@/lib/api";
import { pageApi } from "@/lib/session";
import type { Destination, ProviderListing } from "@/types";
import { FormSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).host.editTitle };
}

async function EditListingForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, destinations, m] = await Promise.all([
    // Hidden listings aren't public, so read it from the host's own list.
    pageApi<ProviderListing[]>("/listings/mine", `/provider/listings/${id}/edit`),
    api<Destination[]>("/destinations"),
    getMessages(),
  ]);
  const listing = mine.find((l) => String(l.id) === id);
  if (!listing) notFound();
  return (
    <>
      <PageHeader title={listing.title} description={listing.isActive ? m.host.activeNote : m.host.hiddenNote} />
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
