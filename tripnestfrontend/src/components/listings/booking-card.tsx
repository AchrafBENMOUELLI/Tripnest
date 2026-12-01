"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheckIcon } from "lucide-react";
import { createBooking } from "@/lib/actions/bookings";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { formatPrice, priceUnit } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ListingType } from "@/types";

type BookingCardProps = {
  listingId: number;
  type: ListingType;
  price: string;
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

export function BookingCard({ listingId, type, price, currency, maxGuests, initial, trips = [], className }: BookingCardProps) {
  const router = useRouter();
  const isStay = type === "STAY";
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
  const units = isStay ? nights : guests; // what the price is multiplied by
  const total = units > 0 ? Number(price) * units : null;

  function onStartChange(value: string) {
    setStart(value);
    setError(null);
    // Keep check-out after check-in.
    if (isStay && end && value && end <= value) setEnd("");
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!start) return setError(isStay ? "Choose your check-in date." : "Choose a date.");
    if (start < today) return setError("This date is in the past.");
    if (isStay && !end) return setError("Choose your check-out date.");
    if (isStay && nights < 1) return setError("Check-out must be after check-in.");
    startTransition(async () => {
      const result = await createBooking({
        listingId,
        startDate: start,
        endDate: isStay ? end : undefined,
        guests,
        tripId: tripId ? Number(tripId) : undefined,
      });
      if (result.ok) return setBooked({ id: result.booking.id, total: result.booking.totalPrice });
      // Booking needs an account: sign in first, then come back to this listing.
      if (result.needsLogin) return router.push(`/login?next=${encodeURIComponent(`/listings/${listingId}`)}`);
      setError(result.error);
    });
  }

  if (booked) {
    return (
      <div
        id={`book-${listingId}`}
        role="status"
        className={cn("flex scroll-mt-24 flex-col gap-4 rounded-3xl border border-border bg-white p-6 shadow-[0_18px_50px_rgba(22,32,27,0.10)]", className)}
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-mint text-forest">
          <CircleCheckIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-extrabold">Booking requested</h2>
          <p className="text-muted-foreground">
            Your dates are held. Pay {formatPrice(booked.total, currency)} from your bookings to confirm.
          </p>
        </div>
        <Link href="/bookings" className={buttonVariants({ size: "lg" })}>
          Go to my bookings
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
      aria-label="Reserve"
      className={cn("flex scroll-mt-24 flex-col gap-5 rounded-3xl border border-border bg-white p-6 shadow-[0_18px_50px_rgba(22,32,27,0.10)]", className)}
    >
      <p className="text-lg">
        <span className="text-2xl font-extrabold">{formatPrice(price, currency)}</span>{" "}
        <span className="text-muted-foreground">/ {priceUnit(type)}</span>
      </p>

      <div className="overflow-hidden rounded-2xl border border-input">
        <div className={cn("grid", isStay && "grid-cols-2")}>
          <div className={fieldBox}>
            <Label htmlFor={`${uid}-start`} className={fieldLabel}>
              {isStay ? "Check-in" : "Date"}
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
            <div className={cn(fieldBox, "border-l border-input")}>
              <Label htmlFor={`${uid}-end`} className={fieldLabel}>
                Check-out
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
            Guests
          </Label>
          <select
            id={`${uid}-guests`}
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className={bareControl}
          >
            {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "guest" : "guests"}
              </option>
            ))}
          </select>
        </div>
      </div>

      {trips.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-trip`} className="text-sm font-bold">
            Add to a trip <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <select
            id={`${uid}-trip`}
            value={tripId}
            onChange={(e) => setTripChoice(e.target.value)}
            className="h-11 rounded-xl border border-input bg-white px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">No trip</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2 text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Reserving..." : "Reserve"}
      </Button>
      <p className="-mt-2 text-center text-sm text-muted-foreground">You won&apos;t pay anything yet.</p>

      {total !== null && (
        <>
          <Separator />
          <dl className="flex flex-col gap-2 text-[15px]">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">
                {formatPrice(price, currency)} × {units} {isStay ? (units === 1 ? "night" : "nights") : units === 1 ? "person" : "people"}
              </dt>
              <dd>{formatPrice(total, currency)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-base font-extrabold">
              <dt>Total</dt>
              <dd>{formatPrice(total, currency)}</dd>
            </div>
          </dl>
        </>
      )}
    </form>
  );
}
