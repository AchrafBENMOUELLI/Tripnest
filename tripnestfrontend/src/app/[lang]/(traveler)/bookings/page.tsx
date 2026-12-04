import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarIcon } from "lucide-react";
import { BookingRow } from "@/components/bookings/booking-row";
import { buttonVariants } from "@/components/ui/button";
import { getMessages } from "@/i18n/server";
import { isUpcoming } from "@/lib/booking-status";
import { pageApi } from "@/lib/session";
import type { Booking, ReviewWithListing } from "@/types";
import { RowsSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).bookings.title };
}

async function BookingsList() {
  const [bookings, myReviews, m] = await Promise.all([
    pageApi<Booking[]>("/bookings/mine", "/bookings"),
    pageApi<ReviewWithListing[]>("/reviews/mine", "/bookings"),
    getMessages(),
  ]);
  const t = m.bookings;

  // The API accepts one review per listing, from travelers with a confirmed booking.
  const reviewed = new Set(myReviews.map((r) => r.listing.id));
  // Reviews the review check held: shown under the listing's most recent booking.
  const held = new Set(myReviews.filter((r) => r.status === "FLAGGED").map((r) => r.listing.id));
  const heldOn = new Set<number>();
  for (const b of bookings) {
    if (held.delete(b.listing.id)) heldOn.add(b.id); // once per listing, newest booking first
  }
  // Offer it once per listing, on its most recent confirmed booking (the API sorts newest first).
  const reviewOn = new Set<number>();
  const offered = new Set<number>(reviewed);
  for (const b of bookings) {
    if (b.status === "CONFIRMED" && !offered.has(b.listing.id)) {
      reviewOn.add(b.id);
      offered.add(b.listing.id);
    }
  }
  const upcoming = bookings
    .filter((b) => isUpcoming(b))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = bookings.filter((b) => !upcoming.includes(b));

  if (bookings.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
          <CalendarIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">{t.emptyTitle}</h2>
          <p className="text-muted-foreground">{t.emptyText}</p>
        </div>
        <Link href="/listings" className={buttonVariants()}>
          {t.explore}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <section aria-labelledby="upcoming" className="flex flex-col gap-4">
        <h2 id="upcoming" className="text-2xl font-extrabold tracking-[-0.02em]">
          {t.upcoming}
        </h2>
        {upcoming.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {upcoming.map((b) => (
              <BookingRow key={b.id} booking={b} upcoming canReview={reviewOn.has(b.id)} reviewHeld={heldOn.has(b.id)} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{t.nothingUpcoming}</p>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past" className="flex flex-col gap-4">
          <h2 id="past" className="text-2xl font-extrabold tracking-[-0.02em]">
            {t.past}
          </h2>
          <ul className="flex flex-col gap-3">
            {past.map((b) => (
              <BookingRow key={b.id} booking={b} upcoming={false} canReview={reviewOn.has(b.id)} reviewHeld={heldOn.has(b.id)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default async function MyBookingsPage() {
  const t = (await getMessages()).bookings;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{t.title}</h1>
        <p className="text-muted-foreground">{t.intro}</p>
      </div>
      <Suspense fallback={<RowsSkeleton rows={3} label={t.loading} />}>
        <BookingsList />
      </Suspense>
    </div>
  );
}
