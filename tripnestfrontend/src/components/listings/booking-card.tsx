"use client";

import { useEffect, useId, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheckIcon } from "lucide-react";
import { createBooking } from "@/lib/actions/bookings";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { guestOptions, SelectField } from "@/components/shared/select-field";
import { useMessages } from "@/i18n/client";
import { toast } from "@/components/shared/toaster";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cancellationTerms } from "@/lib/cancellation";
import { formatDayMonth } from "@/lib/dates";
import type { CancellationPolicy, ListingType, StayQuote } from "@/types";

type BookingCardProps = {
  listingId: number;
  type: ListingType;
  price: string;
  /** Stays: the price of Friday and Saturday nights, if the host set one. */
  weekendPrice?: string | null;
  cancellationPolicy?: CancellationPolicy;
  currency: string;
  maxGuests: number;
  /** From the search (?checkIn=&checkOut=&guests=), so the card starts with the trip being planned. */
  initial?: { checkIn?: string; checkOut?: string; guests?: string };
  /** The traveler's trips (signed in), to file the booking under one. Empty when signed out. */
  trips?: { id: number; title: string; startDate: string; endDate: string }[];
  className?: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const fieldBox = "flex flex-col gap-1 px-4 py-2.5 focus-within:bg-muted/50";
const fieldLabel = "text-xs font-bold text-muted-foreground";
const bareControl = "h-7 w-full bg-transparent text-base font-medium outline-none";

/** "YYYY-MM-DD" for a local date, the format of <input type="date"> and of the bookings API. */
function isoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function nightsBetween(start: string, end: string) {
  return Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS);
}

/**
 * A stay's price night by night (weekend and seasonal prices), from the API so it always matches the booking.
 * null while there are no dates; "loading" and "failed" for the time in between.
 */
function useStayQuote(listingId: number, checkIn: string, checkOut: string) {
  const key = checkIn && checkOut && checkOut > checkIn ? `checkIn=${checkIn}&checkOut=${checkOut}` : "";
  const [result, setResult] = useState<{ key: string; quote: StayQuote | "failed" } | null>(null);
  useEffect(() => {
    if (!key) return;
    let current = true;
    api<StayQuote>(`/listings/${listingId}/quote?${key}`)
      .then((quote) => current && setResult({ key, quote }))
      .catch(() => current && setResult({ key, quote: "failed" }));
    return () => {
      current = false;
    };
  }, [listingId, key]);
  if (!key) return null;
  return result?.key === key ? result.quote : "loading";
}

export function BookingCard({ listingId, type, price, weekendPrice, cancellationPolicy = "FLEXIBLE", currency, maxGuests, initial, trips = [], className }: BookingCardProps) {
  const router = useRouter();
  const m = useMessages();
  const isStay = type === "STAY";
  const price$ = (amount: string | number) => formatPrice(amount, currency, m.locale);
  const uid = useId(); // unique ids: earlier visited listing pages stay mounted (hidden)
  const [today] = useState(() => isoDate(new Date()));
  const [start, setStart] = useState(initial?.checkIn ?? "");
  const [end, setEnd] = useState(isStay ? (initial?.checkOut ?? "") : "");
  const [guests, setGuests] = useState(() => Math.min(Math.max(Number(initial?.guests) || 1, 1), maxGuests));
  const [tripChoice, setTripChoice] = useState<string | null>(null); // null: follow the dates
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<{ id: number; total: string } | null>(null);
  const [pending, startTransition] = useTransition();

  // Suggest the trip whose dates contain the chosen day, until the traveler picks one.
  const suggested = trips.find((t) => start && start >= t.startDate.slice(0, 10) && start <= t.endDate.slice(0, 10));
  const tripId = tripChoice ?? (suggested ? String(suggested.id) : "");
  const nights = isStay && start && end ? nightsBetween(start, end) : 0;
  const quote = useStayQuote(listingId, isStay ? start : "", isStay ? end : "");
  // Experiences: a price per person, worked out here.
  const total = !isStay && guests > 0 ? Number(price) * guests : null;

  function onStartChange(value: string) {
    setStart(value);
    setError(null);
    // Keep check-out after check-in.
    if (isStay && end && value && end <= value) setEnd("");
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!start) return setError(isStay ? m.booking.chooseCheckIn : m.booking.chooseDate);
    if (start < today) return setError(m.booking.pastDate);
    if (isStay && !end) return setError(m.booking.chooseCheckOut);
    if (isStay && nights < 1) return setError(m.booking.checkOutAfter);
    startTransition(async () => {
      const result = await createBooking({
        listingId,
        startDate: start,
        endDate: isStay ? end : undefined,
        guests,
        tripId: tripId ? Number(tripId) : undefined,
      });
      if (result.ok) {
        toast.success(m.toasts.bookingRequested);
        return setBooked({ id: result.booking.id, total: result.booking.totalPrice });
      }
      // Booking needs an account: sign in first, then come back to this listing.
      if (result.needsLogin) return router.push(`/login?next=${encodeURIComponent(`/listings/${listingId}`)}`);
      setError(result.error);
    });
  }

  if (booked) {
    return (
      <div
        id={`book-${listingId}`}
        className={cn("flex scroll-mt-24 flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-[0_18px_50px_rgba(22,32,27,0.10)]", className)}
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-mint text-forest">
          <CircleCheckIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-extrabold">{m.booking.requested}</h2>
          <p className="text-muted-foreground">
            {m.booking.requestedText(price$(booked.total))}
          </p>
        </div>
        <Link href="/bookings" className={buttonVariants({ size: "lg" })}>
          {m.booking.goToBookings}
        </Link>
      </div>
    );
  }

  const minEnd = start ? isoDate(new Date(Date.parse(start) + DAY_MS)) : today;

  return (
    <form
      id={`book-${listingId}`}
      onSubmit={onSubmit}
      noValidate
      aria-label={m.booking.reserve}
      className={cn("flex scroll-mt-24 flex-col gap-5 rounded-3xl border border-border bg-card p-6 shadow-[0_18px_50px_rgba(22,32,27,0.10)]", className)}
    >
      <p className="text-lg">
        <span className="text-2xl font-extrabold whitespace-nowrap">{price$(price)}</span>{" "}
        <span className="text-muted-foreground">/ {isStay ? m.common.perNight : m.common.perPerson}</span>
      </p>
      {isStay && weekendPrice && (
        <p className="-mt-3 text-sm text-muted-foreground">{m.booking.weekendFrom(price$(weekendPrice))}</p>
      )}

      <div className="overflow-hidden rounded-2xl border border-input">
        <div className={cn("grid", isStay && "grid-cols-2")}>
          <div className={fieldBox}>
            <Label htmlFor={`${uid}-start`} className={fieldLabel}>
              {isStay ? m.booking.checkIn : m.booking.date}
            </Label>
            <input
              id={`${uid}-start`}
              type="date"
              min={today}
              value={start}
              onChange={(e) => onStartChange(e.target.value)}
              className={bareControl}
            />
          </div>
          {isStay && (
            <div className={cn(fieldBox, "border-s border-input")}>
              <Label htmlFor={`${uid}-end`} className={fieldLabel}>
                {m.booking.checkOut}
              </Label>
              <input
                id={`${uid}-end`}
                type="date"
                min={minEnd}
                value={end}
                onChange={(e) => {
                  setEnd(e.target.value);
                  setError(null);
                }}
                className={bareControl}
              />
            </div>
          )}
        </div>
        <div className={cn(fieldBox, "border-t border-input")}>
          <Label htmlFor={`${uid}-guests`} className={fieldLabel}>
            {m.booking.guests}
          </Label>
          <SelectField
            id={`${uid}-guests`}
            value={String(guests)}
            onValueChange={(v) => setGuests(Number(v))}
            options={guestOptions(maxGuests, undefined, m.booking.guestCount)}
            variant="bare"
          />
        </div>
      </div>

      {trips.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-trip`} className="text-sm font-bold">
            {m.booking.addToTrip} <span className="font-normal text-muted-foreground">{m.booking.optional}</span>
          </Label>
          <SelectField
            id={`${uid}-trip`}
            value={tripId}
            onValueChange={setTripChoice}
            options={[{ value: "", label: m.booking.noTrip }, ...trips.map((t) => ({ value: String(t.id), label: t.title }))]}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2 text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? m.booking.reserving : m.booking.reserve}
      </Button>
      <p className="-mt-2 text-center text-sm text-muted-foreground">{m.booking.noPayYet}</p>
      {start && start >= today && <CancellationLine policy={cancellationPolicy} checkIn={start} today={today} />}

      {total !== null && (
        <>
          <Separator />
          <dl className="flex flex-col gap-2 text-[0.9375rem]">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">
                {price$(price)} × {m.booking.people(guests)}
              </dt>
              <dd>{price$(total)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-base font-extrabold">
              <dt>{m.booking.total}</dt>
              <dd>{price$(total)}</dd>
            </div>
          </dl>
        </>
      )}

      {quote && (
        <>
          <Separator />
          {quote === "loading" ? (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {m.booking.pricing}
            </p>
          ) : quote === "failed" ? (
            <p className="text-sm text-muted-foreground">{m.booking.quoteFailed}</p>
          ) : (
            <dl className="flex flex-col gap-2 text-[0.9375rem]" aria-live="polite">
              {quote.lines.map((line) => (
                <div key={`${line.kind}-${line.season}-${line.price}`} className="flex justify-between gap-4">
                  <dt className="flex flex-col text-muted-foreground">
                    <span>
                      {price$(line.price)} × {m.booking.nights(line.nights)}
                    </span>
                    {line.kind !== "base" && (
                      <span className="text-sm">{line.kind === "weekend" ? m.booking.weekendNights : line.season}</span>
                    )}
                  </dt>
                  <dd>{price$(line.amount)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 text-base font-extrabold">
                <dt>{m.booking.total}</dt>
                <dd>{price$(quote.total)}</dd>
              </div>
            </dl>
          )}
        </>
      )}
    </form>
  );
}

/** "Free cancellation until 12 May", from the listing's policy and the chosen check-in day. */
function CancellationLine({ policy, checkIn, today }: { policy: CancellationPolicy; checkIn: string; today: string }) {
  const m = useMessages();
  const terms = cancellationTerms(policy, checkIn, today);
  const text = terms.lastEarlyDay
    ? m.cancellation.until(terms.early, terms.late, formatDayMonth(terms.lastEarlyDay, m.locale))
    : m.cancellation.tooLate(terms.late);
  return <p className="-mt-2 text-center text-sm font-semibold text-forest">{text}</p>;
}
