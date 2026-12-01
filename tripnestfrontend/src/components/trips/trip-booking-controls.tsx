"use client";

import { useState, useTransition } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { deleteTrip, setBookingTrip } from "@/lib/actions/trips";
import { Button } from "@/components/ui/button";

/** Pick one of your bookings that isn't in a trip yet and add it to this one. */
export function AddBookingToTrip({ tripId, options }: { tripId: number; options: { id: number; label: string }[] }) {
  const [picked, setPicked] = useState("");
  // The options change when bookings join or leave the trip: fall back to the first one still listed.
  const bookingId = options.some((o) => String(o.id) === picked) ? picked : String(options[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (options.length === 0) {
    return <p className="text-sm text-muted-foreground">All your bookings are already in a trip. Book something new to add it here.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`add-booking-${tripId}`} className="sr-only">
          Booking to add
        </label>
        <select
          id={`add-booking-${tripId}`}
          value={bookingId}
          onChange={(e) => setPicked(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-white px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <Button
          disabled={pending || !bookingId}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const r = await setBookingTrip(Number(bookingId), tripId);
              if (!r.ok) setError(r.error);
            })
          }
        >
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Add to trip
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function RemoveFromTrip({ bookingId }: { bookingId: number }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const r = await setBookingTrip(bookingId, null);
            if (!r.ok) setError(r.error);
          })
        }
      >
        Remove from trip
      </Button>
      {error && (
        <p role="alert" className="w-full text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </>
  );
}

export function DeleteTripButton({ tripId }: { tripId: number }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!confirming) {
    return (
      <Button variant="outline" onClick={() => setConfirming(true)}>
        <Trash2Icon data-icon="inline-start" aria-hidden="true" />
        Delete trip
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">Delete this trip? Its bookings are kept.</span>
      <Button variant="destructive" disabled={pending} onClick={() => startTransition(() => deleteTrip(tripId))}>
        Yes, delete
      </Button>
      <Button variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
        Keep it
      </Button>
    </div>
  );
}
