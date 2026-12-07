import Link from "next/link";
import { ClockIcon, MessageCircleIcon } from "lucide-react";
import { Photo } from "@/components/shared/photo";
import { getMessages } from "@/i18n/server";
import { Badge } from "@/components/ui/badge";
import { bookingStatus } from "@/lib/booking-status";
import { formatDays, nightsBetween } from "@/lib/dates";
import { formatPrice } from "@/lib/format";
import type { Booking } from "@/types";
import { BookingActions } from "./booking-actions";
import { RefundNote } from "./refund-note";
import { ReviewForm } from "./review-form";

export async function BookingRow({
  booking,
  upcoming,
  canReview = false,
  reviewHeld = false,
}: {
  booking: Booking;
  upcoming: boolean;
  canReview?: boolean;
  /** The traveler's review of this listing is held by the review check. */
  reviewHeld?: boolean;
}) {
  const { listing } = booking;
  const { country } = listing.destination;
  const isStay = listing.type === "STAY";
  const m = await getMessages();
  const s = bookingStatus(booking, m.status);
  const total = formatPrice(booking.totalPrice, country.currency, m.locale);
  const detail =
    isStay && booking.endDate
      ? m.booking.nights(nightsBetween(booking.startDate, booking.endDate))
      : m.bookings.experience;

  return (
    <li className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <Link
          href={`/listings/${listing.id}`}
          className="shrink-0"
          tabIndex={-1}
          aria-hidden="true"
        >
          <Photo
            src={listing.imageUrls[0]}
            alt=""
            seed={listing.id}
            kind={isStay ? "stay" : "experience"}
            className="aspect-[16/9] rounded-2xl sm:aspect-square sm:w-28"
          />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Badge variant={s.variant}>{s.label}</Badge>
          <h3 className="text-lg font-bold leading-snug">
            <Link href={`/listings/${listing.id}`} className="hover:underline">
              {listing.title}
            </Link>
          </h3>
          <p className="text-sm text-muted-foreground">
            {listing.destination.name}, {country.name} ·{" "}
            {formatDays(booking.startDate, booking.endDate, m.locale)} · {detail} ·{" "}
            {m.booking.guestCount(booking.guests)}
          </p>
          {booking.trip && (
            <p className="text-sm">
              {m.bookings.partOf}{" "}
              <Link
                href={`/trips/${booking.trip.id}`}
                className="font-semibold text-forest hover:underline"
              >
                {booking.trip.title}
              </Link>
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3 sm:items-end">
          <p className="text-lg font-extrabold">{total}</p>
          <RefundNote booking={booking} currency={country.currency} />
          <Link href={`/messages/${booking.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
            <MessageCircleIcon className="size-4" aria-hidden="true" /> {m.inbox.messageHost}
          </Link>
          {upcoming && (
            <BookingActions
              id={booking.id}
              total={total}
              currency={country.currency}
              canPay={
                booking.status === "PENDING" &&
                booking.paymentStatus === "UNPAID"
              }
              canCancel={booking.status !== "CANCELLED"}
            />
          )}
        </div>
      </div>
      {canReview && (
        <div className="border-t border-border pt-3">
          <ReviewForm listingId={listing.id} title={listing.title} />
        </div>
      )}
      {reviewHeld && (
        <p className="flex items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
          <ClockIcon className="size-4 shrink-0" aria-hidden="true" /> {m.bookings.reviewHeld}
        </p>
      )}
    </li>
  );
}
