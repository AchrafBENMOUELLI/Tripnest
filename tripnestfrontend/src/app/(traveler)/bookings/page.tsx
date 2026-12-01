import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarIcon } from "lucide-react";
import { BookingRow } from "@/components/bookings/booking-row";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isUpcoming } from "@/lib/booking-status";
import { tryApi } from "@/lib/api";
import { getCurrentUser, pageApi } from "@/lib/session";
import type { Booking, Review } from "@/types";

export const metadata: Metadata = { title: "My bookings" };

async function BookingsList() {
  const [bookings, me] = await Promise.all([pageApi<Booking[]>("/bookings/mine", "/bookings"), getCurrentUser()]);

  // The API accepts one review per listing, from travelers with a confirmed booking.
  const confirmedListings = [...new Set(bookings.filter((b) => b.status === "CONFIRMED").map((b) => b.listing.id))];
  const reviewLists = await Promise.all(confirmedListings.map((id) => tryApi<Review[]>(`/reviews?listingId=${id}`)));
  const reviewed = new Set(confirmedListings.filter((_, i) => reviewLists[i]?.some((r) => r.user.id === me?.id)));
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
          <h2 className="text-xl font-bold">No bookings yet</h2>
          <p className="text-muted-foreground">Find a stay or an experience and reserve your dates.</p>
        </div>
        <Link href="/listings" className={buttonVariants()}>
          Start exploring
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <section aria-labelledby="upcoming" className="flex flex-col gap-4">
        <h2 id="upcoming" className="text-2xl font-extrabold tracking-[-0.02em]">
          Upcoming
        </h2>
        {upcoming.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {upcoming.map((b) => (
              <BookingRow key={b.id} booking={b} upcoming canReview={reviewOn.has(b.id)} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Nothing coming up.</p>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past" className="flex flex-col gap-4">
          <h2 id="past" className="text-2xl font-extrabold tracking-[-0.02em]">
            Past and cancelled
          </h2>
          <ul className="flex flex-col gap-3">
            {past.map((b) => (
              <BookingRow key={b.id} booking={b} upcoming={false} canReview={reviewOn.has(b.id)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function MyBookingsPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">My bookings</h1>
        <p className="text-muted-foreground">Pay to confirm a booking, or cancel it for a full refund.</p>
      </div>
      <Suspense
        fallback={
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-36 rounded-3xl" />
            ))}
          </div>
        }
      >
        <BookingsList />
      </Suspense>
    </div>
  );
}
