import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BedDoubleIcon, ChevronLeftIcon, CompassIcon, LogInIcon, LogOutIcon, PencilIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { AddBookingToTrip, DeleteTripButton, RemoveFromTrip } from "@/components/trips/trip-booking-controls";
import { TripPeople } from "@/components/trips/trip-people";
import { getMessages } from "@/i18n/server";
import { Badge } from "@/components/ui/badge";
import { ApiError } from "@/lib/api";
import { bookingStatus } from "@/lib/booking-status";
import { daysBetween, formatDays, formatWeekday } from "@/lib/dates";
import { formatPrice } from "@/lib/format";
import { getCurrentUser, pageApi } from "@/lib/session";
import type { Booking, Trip } from "@/types";
import { HeaderSkeleton, RowsSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).trips.trip };
}

type TripBooking = Trip["bookings"][number];
type DayEvent = { booking: TripBooking; kind: "check-in" | "stay" | "check-out" | "experience" };

/** What happens on each day: check-ins, nights, check-outs and experiences. */
function eventsOn(day: string, bookings: TripBooking[]): DayEvent[] {
  const events: DayEvent[] = [];
  for (const b of bookings) {
    const start = b.startDate.slice(0, 10);
    const end = b.endDate?.slice(0, 10);
    if (b.listing.type === "EXPERIENCE") {
      if (day === start) events.push({ booking: b, kind: "experience" });
    } else if (end) {
      if (day === start) events.push({ booking: b, kind: "check-in" });
      else if (day === end) events.push({ booking: b, kind: "check-out" });
      else if (day > start && day < end) events.push({ booking: b, kind: "stay" });
    }
  }
  const order = { "check-out": 0, "check-in": 1, experience: 2, stay: 3 };
  return events.sort((a, b) => order[a.kind] - order[b.kind]);
}

const eventStyle = {
  "check-in": { icon: LogInIcon, label: "checkIn" },
  "check-out": { icon: LogOutIcon, label: "checkOut" },
  stay: { icon: BedDoubleIcon, label: "stayingAt" },
  experience: { icon: CompassIcon, label: "experience" },
} as const;

async function TripView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let trip: Trip;
  let mine: Booking[];
  const [m, me] = await Promise.all([getMessages(), getCurrentUser()]);
  const t = m.trips;
  const days$ = (start: string, end?: string | null) => formatDays(start, end, m.locale);
  try {
    [trip, mine] = await Promise.all([
      pageApi<Trip>(`/trips/${id}`, `/trips/${id}`),
      pageApi<Booking[]>("/bookings/mine", `/trips/${id}`),
    ]);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  const active = trip.bookings.filter((b) => b.status !== "CANCELLED");
  const days = daysBetween(trip.startDate, trip.endDate);
  const totals = new Map<string, number>();
  for (const b of active) {
    const cur = b.listing.destination.country.currency;
    totals.set(cur, (totals.get(cur) ?? 0) + Number(b.totalPrice));
  }
  const addable = mine
    .filter((b) => !b.trip && b.status !== "CANCELLED")
    .map((b) => ({ id: b.id, label: `${b.listing.title} · ${days$(b.startDate, b.endDate)}` }));
  const meId = me?.id ?? -1;
  const isOwner = trip.user.id === meId;
  const outside = active.filter((b) => (b.endDate ?? b.startDate).slice(0, 10) < days[0] || b.startDate.slice(0, 10) > days.at(-1)!);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <Link href="/trips" className="flex w-fit items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-forest">
          <ChevronLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" /> {t.allTrips}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{trip.title}</h1>
          {isOwner && (
            <Link href={`/trips/${trip.id}/edit`} className={buttonVariants({ variant: "outline" })}>
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
              {t.editTrip}
            </Link>
          )}
        </div>
        <p className="text-lg text-muted-foreground">
          {days$(trip.startDate, trip.endDate)} · {t.days(days.length)}
          {totals.size > 0 && <> · {t.booked([...totals].map(([cur, n]) => formatPrice(n, cur, m.locale)).join(" + "))}</>}
        </p>
        {trip.destinations.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {trip.destinations.map((d) => (
              <li key={d.id}>
                <Link href={`/destinations/${d.slug}`} className="flex h-9 items-center rounded-full bg-mint px-4 text-sm font-semibold text-forest hover:bg-secondary/70">
                  {d.name}, {d.country.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {trip.notes && <p className="max-w-prose rounded-2xl bg-sand/50 p-4 leading-relaxed whitespace-pre-line">{trip.notes}</p>}
        {!isOwner && <p className="max-w-prose text-sm text-muted-foreground">{t.sharedNote(trip.user.firstName)}</p>}
      </div>

      <TripPeople tripId={trip.id} owner={trip.user} members={trip.members.map((mm) => mm.user)} meId={meId} />

      <section aria-labelledby="plan" className="flex flex-col gap-4">
        <h2 id="plan" className="text-2xl font-extrabold tracking-[-0.02em]">
          {t.dayByDay}
        </h2>
        <ol className="flex flex-col">
          {days.map((day, i) => {
            const events = eventsOn(day, active);
            return (
              <li key={day} className="grid grid-cols-[72px_1fr] gap-4 sm:grid-cols-[110px_1fr]">
                <div className="flex flex-col border-e-2 border-border pe-4 pt-4 text-end">
                  <span className="text-xs font-bold text-muted-foreground uppercase">{t.day(i + 1)}</span>
                  <span className="text-sm font-semibold">{formatWeekday(day, m.locale)}</span>
                </div>
                <div className="flex flex-col gap-2 py-3">
                  {events.length === 0 ? (
                    <p className="py-1 text-sm text-muted-foreground">{t.freeDay}</p>
                  ) : (
                    events.map(({ booking, kind }) => {
                      const { icon: Icon, label } = eventStyle[kind];
                      return (
                        <Link
                          key={`${booking.id}-${kind}`}
                          href={`/listings/${booking.listing.id}`}
                          className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3 hover:border-forest"
                        >
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                            <Icon className="size-[18px]" aria-hidden="true" />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-xs font-bold text-muted-foreground uppercase">
                              {t[label]}
                              {booking.user.id !== meId && <> · {booking.user.firstName}</>}
                            </span>
                            <span className="truncate font-bold">{booking.listing.title}</span>
                          </span>
                        </Link>
                      );
                    })
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {outside.length > 0 && (
          <p className="text-sm font-semibold text-warning">
            {t.outside(outside.length)}
          </p>
        )}
      </section>

      <section aria-labelledby="in-trip" className="flex flex-col gap-4">
        <h2 id="in-trip" className="text-2xl font-extrabold tracking-[-0.02em]">
          {t.inTrip}
        </h2>
        {trip.bookings.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {trip.bookings.map((b) => {
              const s = bookingStatus(b, m.status);
              return (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <Link href={`/listings/${b.listing.id}`} className="font-bold hover:underline">
                      {b.listing.title}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {b.listing.destination.name} · {days$(b.startDate, b.endDate)} ·{" "}
                      {formatPrice(b.totalPrice, b.listing.destination.country.currency, m.locale)}
                    </p>
                    {b.user.id !== meId && <p className="text-sm font-semibold text-forest">{t.bookedBy(b.user.firstName)}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={s.variant}>{s.label}</Badge>
                    {b.user.id === meId && <RemoveFromTrip bookingId={b.id} />}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted-foreground">{t.noBookings}</p>
        )}
        <div className="flex flex-col gap-2 rounded-2xl bg-muted/60 p-4">
          <p className="font-bold">{t.addYours}</p>
          <AddBookingToTrip tripId={trip.id} options={addable} />
        </div>
      </section>

      {isOwner && (
        <div className="border-t border-border pt-6">
          <DeleteTripButton tripId={trip.id} />
        </div>
      )}
    </div>
  );
}

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const m = await getMessages();
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-10">
          <HeaderSkeleton action />
          <RowsSkeleton rows={5} label={m.trips.loading} />
        </div>
      }
    >
      <TripView params={params} />
    </Suspense>
  );
}
