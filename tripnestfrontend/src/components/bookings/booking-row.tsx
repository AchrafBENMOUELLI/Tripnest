import Link from "next/link";
import { Photo } from "@/components/shared/photo";
import { Badge } from "@/components/ui/badge";
import { formatDays, nightsBetween } from "@/lib/dates";
import { formatPrice } from "@/lib/format";
import type { Booking } from "@/types";
import { BookingActions } from "./booking-actions";

function status(b: Booking) {
  if (b.status === "CANCELLED") {
    return { label: b.paymentStatus === "REFUNDED" ? "Cancelled · refunded" : "Cancelled", variant: "danger" as const };
  }
  if (b.paymentStatus === "PAID") return { label: "Confirmed · paid", variant: "success" as const };
  return { label: "Awaiting payment", variant: "warning" as const };
}

export function BookingRow({ booking, upcoming }: { booking: Booking; upcoming: boolean }) {
  const { listing } = booking;
  const { country } = listing.destination;
  const isStay = listing.type === "STAY";
  const s = status(booking);
  const total = formatPrice(booking.totalPrice, country.currency);
  const detail = isStay && booking.endDate
    ? `${nightsBetween(booking.startDate, booking.endDate)} nights`
    : "Experience";

  return (
    <li className="flex flex-col gap-4 rounded-3xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:gap-6">
      <Link href={`/listings/${listing.id}`} className="shrink-0" tabIndex={-1} aria-hidden="true">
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
          {listing.destination.name}, {country.name} · {formatDays(booking.startDate, booking.endDate)} · {detail} ·{" "}
          {booking.guests} {booking.guests === 1 ? "guest" : "guests"}
        </p>
        {booking.trip && (
          <p className="text-sm">
            Part of{" "}
            <Link href={`/trips/${booking.trip.id}`} className="font-semibold text-forest hover:underline">
              {booking.trip.title}
            </Link>
          </p>
        )}
      </div>
      <div className="flex flex-col gap-3 sm:items-end">
        <p className="text-lg font-extrabold">{total}</p>
        {upcoming && (
          <BookingActions
            id={booking.id}
            total={total}
            canPay={booking.status === "PENDING" && booking.paymentStatus === "UNPAID"}
            canCancel={booking.status !== "CANCELLED"}
          />
        )}
      </div>
    </li>
  );
}
