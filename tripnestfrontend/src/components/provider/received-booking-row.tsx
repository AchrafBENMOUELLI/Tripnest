import Link from "next/link";
import { MessageCircleIcon } from "lucide-react";
import { BookingActions } from "@/components/bookings/booking-actions";
import { RefundNote } from "@/components/bookings/refund-note";
import { Badge } from "@/components/ui/badge";
import { bookingStatus } from "@/lib/booking-status";
import { getMessages } from "@/i18n/server";
import { dayAndMonth, formatDays, nightsBetween } from "@/lib/dates";
import { formatPrice } from "@/lib/format";
import type { Booking } from "@/types";

/** One booking on the host's listing: who, what, when, how much. Hosts can cancel upcoming ones. */
export async function ReceivedBookingRow({ booking, actions = false }: { booking: Booking; actions?: boolean }) {
  const { listing, user } = booking;
  const m = await getMessages();
  const s = bookingStatus(booking, m.status);
  const start = dayAndMonth(booking.startDate, m.locale);
  const total = formatPrice(booking.totalPrice, listing.destination.country.currency, m.locale);
  const length =
    listing.type === "STAY" && booking.endDate ? m.booking.nights(nightsBetween(booking.startDate, booking.endDate)) : m.host.experience;

  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-border bg-card p-4">
      <div aria-hidden="true" className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-mint text-forest">
        <span className="text-lg leading-none font-extrabold">{start.day}</span>
        <span className="text-xs font-bold uppercase">{start.month}</span>
      </div>
      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
        <p className="font-bold">
          {user ? `${user.firstName} ${user.lastName}` : m.host.traveler}
          <span className="font-normal text-muted-foreground">
            {" "}
            · {m.booking.guestCount(booking.guests)}
          </span>
        </p>
        <p className="text-sm text-muted-foreground sm:truncate">
          <Link href={`/listings/${listing.id}`} className="font-semibold text-ink hover:underline">
            {listing.title}
          </Link>{" "}
          · {formatDays(booking.startDate, booking.endDate, m.locale)} · {length}
        </p>
        {user && <p className="truncate text-sm text-muted-foreground">{user.email}</p>}
      </div>
      <div className="flex flex-col items-start gap-1.5 sm:items-end">
        <span className="text-[0.9375rem] font-extrabold">{total}</span>
        <Badge variant={s.variant}>{s.label}</Badge>
        <RefundNote booking={booking} currency={listing.destination.country.currency} />
        <Link href={`/messages/${booking.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
          <MessageCircleIcon className="size-4" aria-hidden="true" /> {m.inbox.messageGuest}
        </Link>
      </div>
      {actions && booking.status !== "CANCELLED" && (
        <div className="w-full border-t border-border pt-3 sm:w-auto sm:border-0 sm:pt-0">
          <BookingActions id={booking.id} total={total} currency={listing.destination.country.currency} canPay={false} canCancel asHost />
        </div>
      )}
    </li>
  );
}
