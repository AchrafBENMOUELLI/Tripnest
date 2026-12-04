"use client";

import { useState, useTransition } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { deleteTrip, setBookingTrip } from "@/lib/actions/trips";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/shared/select-field";
import { useMessages } from "@/i18n/client";

/** Pick one of your bookings that isn't in a trip yet and add it to this one. */
export function AddBookingToTrip({ tripId, options }: { tripId: number; options: { id: number; label: string }[] }) {
  const m = useMessages();
  const [picked, setPicked] = useState("");
  // The options change when bookings join or leave the trip: fall back to the first one still listed.
  const bookingId = options.some((o) => String(o.id) === picked) ? picked : String(options[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (options.length === 0) {
    return <p className="text-sm text-muted-foreground">{m.trips.allInTrips}</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`add-booking-${tripId}`} className="sr-only">
          {m.trips.bookingToAdd}
        </label>
        <SelectField
          id={`add-booking-${tripId}`}
          value={bookingId}
          onValueChange={setPicked}
          options={options.map((o) => ({ value: String(o.id), label: o.label }))}
          className="min-w-0 flex-1"
        />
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
          {m.trips.addToTrip}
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
  const m = useMessages();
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
        {m.trips.removeFromTrip}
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
  const m = useMessages();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!confirming) {
    return (
      <Button variant="outline" onClick={() => setConfirming(true)}>
        <Trash2Icon data-icon="inline-start" aria-hidden="true" />
        {m.trips.deleteTrip}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{m.trips.confirmDelete}</span>
      <Button variant="destructive" disabled={pending} onClick={() => startTransition(() => deleteTrip(tripId))}>
        {m.trips.yesDelete}
      </Button>
      <Button variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
        {m.trips.keep}
      </Button>
    </div>
  );
}
