import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/page-header";
import { ReceivedBookingRow } from "@/components/provider/received-booking-row";
import { getMessages } from "@/i18n/server";
import { isUpcoming } from "@/lib/booking-status";
import { pageApi } from "@/lib/session";
import type { Booking } from "@/types";
import { RowsSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).host.bookingsTitle };
}

async function ReceivedBookings() {
  const [bookings, m] = await Promise.all([pageApi<Booking[]>("/bookings/received", "/provider/bookings"), getMessages()]);
  const upcoming = bookings.filter((b) => isUpcoming(b)).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = bookings.filter((b) => !upcoming.includes(b));

  if (bookings.length === 0) {
    return <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">{m.host.noBookings}</p>;
  }
  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="upcoming" className="flex flex-col gap-4">
        <h2 id="upcoming" className="text-xl font-extrabold">
          {m.bookings.upcoming} <span className="text-muted-foreground">({upcoming.length})</span>
        </h2>
        {upcoming.length ? (
          <ul className="flex flex-col gap-2">
            {upcoming.map((b) => (
              <ReceivedBookingRow key={b.id} booking={b} actions />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{m.bookings.nothingUpcoming}</p>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past" className="flex flex-col gap-4">
          <h2 id="past" className="text-xl font-extrabold">
            {m.bookings.past} <span className="text-muted-foreground">({past.length})</span>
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

export default async function ProviderBookingsPage() {
  const m = await getMessages();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={m.host.bookingsHeading} description={m.host.bookingsIntro} />
      <Suspense fallback={<RowsSkeleton rows={4} thumb="date" label={m.bookings.loading} />}>
        <ReceivedBookings />
      </Suspense>
    </div>
  );
}
