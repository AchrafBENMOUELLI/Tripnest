import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/page-header";
import { ReceivedBookingRow } from "@/components/provider/received-booking-row";
import { isUpcoming } from "@/lib/booking-status";
import { pageApi } from "@/lib/session";
import type { Booking } from "@/types";
import { RowsSkeleton } from "@/components/shared/skeletons";

export const metadata: Metadata = { title: "Bookings received" };

async function ReceivedBookings() {
  const bookings = await pageApi<Booking[]>("/bookings/received", "/provider/bookings");
  const upcoming = bookings.filter((b) => isUpcoming(b)).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = bookings.filter((b) => !upcoming.includes(b));

  if (bookings.length === 0) {
    return <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">No bookings yet. They appear here as soon as a traveler reserves.</p>;
  }
  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="upcoming" className="flex flex-col gap-4">
        <h2 id="upcoming" className="text-xl font-extrabold">
          Upcoming <span className="text-muted-foreground">({upcoming.length})</span>
        </h2>
        {upcoming.length ? (
          <ul className="flex flex-col gap-2">
            {upcoming.map((b) => (
              <ReceivedBookingRow key={b.id} booking={b} actions />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Nothing coming up.</p>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past" className="flex flex-col gap-4">
          <h2 id="past" className="text-xl font-extrabold">
            Past and cancelled <span className="text-muted-foreground">({past.length})</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {past.map((b) => (
              <ReceivedBookingRow key={b.id} booking={b} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function ProviderBookingsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Bookings" description="Every reservation on your listings. Travelers pay to confirm; you can cancel if needed." />
      <Suspense fallback={<RowsSkeleton rows={4} thumb="date" label="Loading bookings" />}>
        <ReceivedBookings />
      </Suspense>
    </div>
  );
}
