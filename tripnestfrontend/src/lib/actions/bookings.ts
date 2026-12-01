"use server";

import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api";
import { authApi, getToken } from "@/lib/session";
import type { Booking } from "@/types";

export type BookingResult =
  | { ok: true; booking: Booking }
  | { ok: false; error: string; needsLogin?: boolean };

export type NewBooking = { listingId: number; startDate: string; endDate?: string; guests: number; tripId?: number };

function failure(e: unknown, fallback: string): BookingResult {
  if (e instanceof ApiError) {
    if (e.status === 401) return { ok: false, needsLogin: true, error: "Please sign in first." };
    if (e.status === 403) return { ok: false, error: "Your account can't do this." };
    // 400 (dates), 409 (taken / no places left): the API's message is written for people.
    if (e.status === 400 || e.status === 409 || e.status === 404) return { ok: false, error: e.message };
  }
  return { ok: false, error: fallback };
}

export async function createBooking(input: NewBooking): Promise<BookingResult> {
  if (!(await getToken())) return { ok: false, needsLogin: true, error: "Please sign in first." };
  try {
    const booking = await authApi<Booking>("/bookings", { method: "POST", body: JSON.stringify(input) });
    revalidatePath("/bookings");
    if (input.tripId) revalidatePath("/trips/[id]", "page");
    return { ok: true, booking };
  } catch (e) {
    return failure(e, "We couldn't save your booking. Please try again in a moment.");
  }
}

/** Simulated payment: no card, the API just marks the booking as paid and confirmed. */
export async function payBooking(id: number): Promise<BookingResult> {
  try {
    const booking = await authApi<Booking>(`/bookings/${id}/pay`, { method: "POST" });
    revalidatePath("/bookings");
    return { ok: true, booking };
  } catch (e) {
    return failure(e, "The payment didn't go through. Please try again.");
  }
}

export async function cancelBooking(id: number): Promise<BookingResult> {
  try {
    const booking = await authApi<Booking>(`/bookings/${id}/cancel`, { method: "POST" });
    revalidatePath("/bookings");
    revalidatePath("/provider", "layout"); // hosts can cancel bookings on their listings too
    return { ok: true, booking };
  } catch (e) {
    return failure(e, "We couldn't cancel this booking. Please try again.");
  }
}
