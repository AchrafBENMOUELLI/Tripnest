import Link from "next/link";
import { BookingActions } from "@/components/bookings/booking-actions";
import { Badge } from "@/components/ui/badge";
import { bookingStatus } from "@/lib/booking-status";
import { formatDays, nightsBetween } from "@/lib/dates";
import { formatPrice } from "@/lib/format";
import type { Booking } from "@/types";

const dayNum = new Intl.DateTimeFormat("en", { day: "numeric", timeZone: "UTC" });
const monthShort = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

/** One booking on the host's listing: who, what, when, how much. Hosts can cancel upcoming ones. */
export function ReceivedBookingRow({ booking, actions = false }: { booking: Booking; actions?: boolean }) {
  const { listing, user } = booking;
  const s = bookingStatus(booking);
  const start = new Date(booking.startDate);
  const total = formatPrice(booking.totalPrice, listing.destination.country.currency);
  const length =
    listing.type === "STAY" && booking.endDate ? `${nightsBetween(booking.startDate, booking.endDate)} nights` : "Experience";

  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-border bg-white p-4">
      <div aria-hidden="true" className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-mint text-forest">
        <span className="text-lg leading-none font-extrabold">{dayNum.format(start)}</span>
        <span className="text-xs font-bold uppercase">{monthShort.format(start)}</span>
      </div>
      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
        <p className="font-bold">
          {user ? `${user.firstName} ${user.lastName}` : "Traveler"}
          <span className="font-normal text-muted-foreground">
            {" "}
            · {booking.guests} {booking.guests === 1 ? "guest" : "guests"}
          </span>
        </p>
        <p className="text-sm text-muted-foreground sm:truncate">
          <Link href={`/listings/${listing.id}`} className="font-semibold text-ink hover:underline">
            {listing.title}
          </Link>{" "}
          · {formatDays(booking.startDate, booking.endDate)} · {length}
        </p>
        {user && <p className="truncate text-sm text-muted-foreground">{user.email}</p>}
      </div>
      <div className="flex flex-col items-start gap-1.5 sm:items-end">
        <span className="text-[15px] font-extrabold">{total}</span>
        <Badge variant={s.variant}>{s.label}</Badge>
      </div>
      {actions && booking.status !== "CANCELLED" && (
        <div className="w-full border-t border-border pt-3 sm:w-auto sm:border-0 sm:pt-0">
          <BookingActions id={booking.id} total={total} canPay={false} canCancel />
        </div>
      )}
    </li>
  );
}
