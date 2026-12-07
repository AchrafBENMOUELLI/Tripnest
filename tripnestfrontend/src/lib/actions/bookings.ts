"use server";

import { revalidatePath } from "@/i18n/revalidate";
import { actionMessages, type ActionMessages } from "@/i18n/action-messages";
import { ApiError } from "@/lib/api";
import { translateApiError } from "@/lib/api-errors";
import { authApi, getToken } from "@/lib/session";
import type { Booking, RefundPreview } from "@/types";

export type BookingResult =
  | { ok: true; booking: Booking }
  | { ok: false; error: string; needsLogin?: boolean };

export type NewBooking = { listingId: number; startDate: string; endDate?: string; guests: number; tripId?: number };

function failure(e: unknown, fallback: string, m: ActionMessages): BookingResult {
  if (e instanceof ApiError) {
    if (e.status === 401) return { ok: false, needsLogin: true, error: m.bookings.errors.signIn };
    // 403: an unconfirmed email has its own message ("Confirm your email first").
    if (e.status === 403) return { ok: false, error: translateApiError(e.message, m.apiErrors) ?? m.bookings.errors.notAllowed };
    // 400 (dates), 409 (taken / no places left), 404: the API's message, in the page's language when we know it.
    if (e.status === 400 || e.status === 409 || e.status === 404) {
      return { ok: false, error: translateApiError(e.message, m.apiErrors) ?? (m.lang === "en" ? e.message : fallback) };
    }
  }
  return { ok: false, error: fallback };
}

export async function createBooking(input: NewBooking): Promise<BookingResult> {
  const m = await actionMessages();
  if (!(await getToken())) return { ok: false, needsLogin: true, error: m.bookings.errors.signIn };
  try {
    const booking = await authApi<Booking>("/bookings", { method: "POST", body: JSON.stringify(input) });
    revalidatePath("/bookings");
    if (input.tripId) revalidatePath("/trips/[id]", "page");
    return { ok: true, booking };
  } catch (e) {
    return failure(e, m.bookings.errors.saveFailed, m);
  }
}

/** Simulated payment: no card, the API just marks the booking as paid and confirmed. */
export async function payBooking(id: number): Promise<BookingResult> {
  const m = await actionMessages();
  try {
    const booking = await authApi<Booking>(`/bookings/${id}/pay`, { method: "POST" });
    revalidatePath("/bookings");
    return { ok: true, booking };
  } catch (e) {
    return failure(e, m.bookings.errors.payFailed, m);
  }
}

export async function cancelBooking(id: number): Promise<BookingResult> {
  const m = await actionMessages();
  try {
    const booking = await authApi<Booking>(`/bookings/${id}/cancel`, { method: "POST" });
    revalidatePath("/bookings");
    revalidatePath("/provider", "layout"); // hosts can cancel bookings on their listings too
    return { ok: true, booking };
  } catch (e) {
    return failure(e, m.bookings.errors.cancelFailed, m);
  }
}

/** What cancelling now would give back (the listing's policy, or everything when the host cancels). null if it can't be read. */
export async function getRefundPreview(id: number): Promise<RefundPreview | null> {
  try {
    return await authApi<RefundPreview>(`/bookings/${id}/refund`);
  } catch {
    return null;
  }
}
