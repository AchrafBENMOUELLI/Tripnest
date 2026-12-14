"use server";

import { flash } from "@/lib/flash";
import { revalidatePath } from "@/i18n/revalidate";
import { redirect } from "next/navigation";
import { actionMessages } from "@/i18n/action-messages";
import type { Messages } from "@/i18n/messages";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/session";
import type { Trip } from "@/types";

export type TripFormState = {
  error?: string;
  values?: { title: string; startDate: string; endDate: string; notes: string; destinationIds: string[] };
} | undefined;

function readTrip(data: FormData) {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  return {
    title: text("title"),
    startDate: text("startDate"),
    endDate: text("endDate"),
    notes: text("notes"),
    destinationIds: data.getAll("destinationIds").map(String),
  };
}

type TripValues = NonNullable<NonNullable<TripFormState>["values"]>;

function checkTrip(values: TripValues, t: Messages["trips"]["form"]) {
  if (values.title.length < 2) return t.errorName;
  if (!values.startDate || !values.endDate) return t.errorDates;
  if (values.endDate < values.startDate) return t.errorOrder;
  return null;
}

/** Create a trip (id null) or update one, then open it. */
export async function saveTrip(id: number | null, _prev: TripFormState, data: FormData): Promise<TripFormState> {
  const values = readTrip(data);
  const t = (await actionMessages()).trips.form;
  const error = checkTrip(values, t);
  if (error) return { error, values };

  let trip: Trip;
  try {
    trip = await authApi<Trip>(id ? `/trips/${id}` : "/trips", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify({
        title: values.title,
        startDate: values.startDate,
        endDate: values.endDate,
        // Updating with "" clears the notes; a new trip simply has none.
        ...(values.notes || id ? { notes: values.notes } : {}),
        destinationIds: values.destinationIds.map(Number),
      }),
    });
  } catch (e) {
    const message =
      e instanceof ApiError && e.status === 400 ? t.errorCheck : t.errorSave;
    return { error: message, values };
  }
  revalidatePath("/trips");
  revalidatePath("/trips/[id]", "page");
  await flash(id ? "tripSaved" : "tripCreated");
  redirect(`/trips/${trip.id}`);
}

export async function deleteTrip(id: number) {
  await authApi(`/trips/${id}`, { method: "DELETE" });
  revalidatePath("/trips");
  revalidatePath("/bookings");
  await flash("tripDeleted");
  redirect("/trips");
}

export type TripResult = { ok: true } | { ok: false; error: string };

/** Put a booking into a trip, or take it out (tripId null). */
export async function setBookingTrip(bookingId: number, tripId: number | null): Promise<TripResult> {
  try {
    await authApi(`/bookings/${bookingId}/trip`, { method: "PATCH", body: JSON.stringify({ tripId }) });
  } catch {
    return { ok: false, error: (await actionMessages()).trips.updateFailed };
  }
  revalidatePath("/trips"); // trip cards show a booking count
  revalidatePath("/trips/[id]", "page"); // every trip page (the booking may leave one trip for another)
  revalidatePath("/bookings");
  return { ok: true };
}

export type InviteResult = { ok: true; name: string } | { ok: false; error: string };

/** The trip's owner adds a friend by the email of their TripNest account. */
export async function inviteToTrip(tripId: number, email: string): Promise<InviteResult> {
  const t = (await actionMessages()).trips.errors;
  const address = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(address)) return { ok: false, error: t.email };
  let trip: Trip;
  try {
    trip = await authApi<Trip>(`/trips/${tripId}/members`, { method: "POST", body: JSON.stringify({ email: address }) });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { ok: false, error: t.noAccount };
    if (e instanceof ApiError && e.status === 409) return { ok: false, error: t.already };
    if (e instanceof ApiError && e.status === 400) return { ok: false, error: t.self };
    return { ok: false, error: t.failed };
  }
  revalidatePath("/trips");
  revalidatePath("/trips/[id]", "page");
  const added = trip.members.at(-1)?.user;
  return { ok: true, name: added ? added.firstName : address };
}

/** The owner removes someone, or a member leaves (their own id: then back to the trips list). */
export async function removeFromTrip(tripId: number, userId: number, leaving: boolean): Promise<TripResult> {
  try {
    await authApi(`/trips/${tripId}/members/${userId}`, { method: "DELETE" });
  } catch {
    return { ok: false, error: (await actionMessages()).trips.errors.failed };
  }
  revalidatePath("/trips");
  revalidatePath("/trips/[id]", "page");
  revalidatePath("/bookings");
  if (leaving) {
    await flash("leftTrip");
    redirect("/trips");
  }
  return { ok: true };
}
