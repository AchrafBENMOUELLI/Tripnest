"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/session";
import type { Trip } from "@/types";

export type TripFormState = {
  error?: string;
  values?: { title: string; startDate: string; endDate: string; notes: string; destinationIds: string[] };
} | undefined;

export async function createTrip(_prev: TripFormState, data: FormData): Promise<TripFormState> {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const values = {
    title: text("title"),
    startDate: text("startDate"),
    endDate: text("endDate"),
    notes: text("notes"),
    destinationIds: data.getAll("destinationIds").map(String),
  };
  if (values.title.length < 2) return { error: "Give your trip a name (2 characters or more).", values };
  if (!values.startDate || !values.endDate) return { error: "Choose the first and last day of the trip.", values };
  if (values.endDate < values.startDate) return { error: "The last day must be on or after the first day.", values };

  let trip: Trip;
  try {
    trip = await authApi<Trip>("/trips", {
      method: "POST",
      body: JSON.stringify({
        title: values.title,
        startDate: values.startDate,
        endDate: values.endDate,
        ...(values.notes ? { notes: values.notes } : {}),
        destinationIds: values.destinationIds.map(Number),
      }),
    });
  } catch (e) {
    const message = e instanceof ApiError && e.status === 400 ? "Check the trip details and try again." : "We couldn't create the trip. Please try again.";
    return { error: message, values };
  }
  revalidatePath("/trips");
  redirect(`/trips/${trip.id}`);
}

export async function deleteTrip(id: number) {
  await authApi(`/trips/${id}`, { method: "DELETE" });
  revalidatePath("/trips");
  revalidatePath("/bookings");
  redirect("/trips");
}

export type TripResult = { ok: true } | { ok: false; error: string };

/** Put a booking into a trip, or take it out (tripId null). */
export async function setBookingTrip(bookingId: number, tripId: number | null): Promise<TripResult> {
  try {
    await authApi(`/bookings/${bookingId}/trip`, { method: "PATCH", body: JSON.stringify({ tripId }) });
  } catch {
    return { ok: false, error: "We couldn't update this trip. Please try again." };
  }
  revalidatePath("/trips"); // trip cards show a booking count
  revalidatePath("/trips/[id]", "page"); // every trip page (the booking may leave one trip for another)
  revalidatePath("/bookings");
  return { ok: true };
}
