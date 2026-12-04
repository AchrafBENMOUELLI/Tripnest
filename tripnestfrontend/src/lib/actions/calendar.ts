"use server";

import { actionMessages } from "@/i18n/action-messages";
import { revalidatePath } from "@/i18n/revalidate";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/session";

export type CalendarResult = { ok: true } | { ok: false; error: string };

/** Closes days on one of the host's listings (first and last day included). */
export async function closeDays(listingId: number, startDate: string, endDate: string, reason: string): Promise<CalendarResult> {
  const m = (await actionMessages()).calendar;
  if (!startDate || !endDate) return { ok: false, error: m.errorDates };
  if (endDate < startDate) return { ok: false, error: m.errorOrder };
  try {
    await authApi(`/listings/${listingId}/blocks`, {
      method: "POST",
      body: JSON.stringify({ startDate, endDate, ...(reason.trim() ? { reason: reason.trim() } : {}) }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return { ok: false, error: m.errorBooked };
    if (e instanceof ApiError && e.status === 400) return { ok: false, error: m.errorPast };
    return { ok: false, error: m.failed };
  }
  revalidatePath("/provider/calendar");
  return { ok: true };
}

export async function reopenDays(listingId: number, blockId: number): Promise<CalendarResult> {
  try {
    await authApi(`/listings/${listingId}/blocks/${blockId}`, { method: "DELETE" });
  } catch {
    return { ok: false, error: (await actionMessages()).calendar.failed };
  }
  revalidatePath("/provider/calendar");
  return { ok: true };
}
