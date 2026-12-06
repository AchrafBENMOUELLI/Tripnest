import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingForm } from "@/components/provider/listing-form";
import { SeasonsEditor } from "@/components/provider/seasons-editor";
import { PageHeader } from "@/components/workspace/page-header";
import { getMessages } from "@/i18n/server";
import { api } from "@/lib/api";
import { formatDays } from "@/lib/dates";
import { pageApi } from "@/lib/session";
import type { Destination, ProviderListing, Season } from "@/types";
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
  // Seasonal prices: stays only (experiences are priced per person).
  const seasons = listing.type === "STAY" ? await pageApi<Season[]>(`/listings/${id}/seasons`, `/provider/listings/${id}/edit`) : null;
  return (
    <>
      <PageHeader title={listing.title} description={listing.isActive ? m.host.activeNote : m.host.hiddenNote} />
      <ListingForm listing={listing} destinations={destinations} />
      {/* Saved on its own, right away: after the form and its Save button. */}
      {seasons && (
        <SeasonsEditor
          listingId={listing.id}
          // Dates formatted here only: the server's and the browser's date ranges can differ by an invisible space.
          seasons={seasons.map((s) => ({ ...s, dates: formatDays(s.startDate, s.endDate, m.locale) }))}
          currency={listing.destination.country.currency}
          today={new Date().toISOString().slice(0, 10)}
        />
      )}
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
