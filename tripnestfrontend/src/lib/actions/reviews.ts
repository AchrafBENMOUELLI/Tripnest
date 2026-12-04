"use server";

import { revalidatePath } from "@/i18n/revalidate";
import { ApiError } from "@/lib/api";
import { translateApiError } from "@/lib/api-errors";
import { actionMessages } from "@/i18n/action-messages";
import { authApi } from "@/lib/session";

export type ReviewResult = { ok: true } | { ok: false; error: string };

export async function createReview(listingId: number, rating: number, comment: string): Promise<ReviewResult> {
  const text = comment.trim();
  const m = await actionMessages();
  const t = m.reviewForm.errors;
  if (!(rating >= 1 && rating <= 5)) return { ok: false, error: t.rating };
  if (text.length < 3) return { ok: false, error: t.tooShort };
  try {
    await authApi("/reviews", { method: "POST", body: JSON.stringify({ listingId, rating, comment: text }) });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return { ok: false, error: t.duplicate };
    if (e instanceof ApiError && (e.status === 403 || e.status === 400)) return { ok: false, error: translateApiError(e.message, m.apiErrors) ?? t.failed };
    return { ok: false, error: t.failed };
  }
  // Not /bookings: refreshing it would remove the form before the "Thanks" message shows.
  // The "Leave a review" button is gone the next time the page loads.
  revalidatePath(`/listings/${listingId}`);
  return { ok: true };
}

/** Authors and admins can delete a review. */
export async function deleteReview(id: number): Promise<ReviewResult> {
  try {
    await authApi(`/reviews/${id}`, { method: "DELETE" });
  } catch {
    return { ok: false, error: (await actionMessages()).reviewForm.errors.deleteFailed };
  }
  revalidatePath("/admin/reviews");
  revalidatePath("/listings/[id]", "page"); // the listing page shows reviews and the rating
  return { ok: true };
}

/** The host answers a review on one of their listings (again: replaces the answer). */
export async function saveReply(id: number, listingId: number, reply: string): Promise<ReviewResult> {
  const m = (await actionMessages()).hostReviews;
  const text = reply.trim();
  if (text.length < 2) return { ok: false, error: m.tooShort };
  try {
    await authApi(`/reviews/${id}/reply`, { method: "PUT", body: JSON.stringify({ reply: text }) });
  } catch {
    return { ok: false, error: m.failed };
  }
  revalidatePath("/provider/reviews");
  revalidatePath(`/listings/${listingId}`);
  return { ok: true };
}

export async function deleteReply(id: number, listingId: number): Promise<ReviewResult> {
  try {
    await authApi(`/reviews/${id}/reply`, { method: "DELETE" });
  } catch {
    return { ok: false, error: (await actionMessages()).hostReviews.failed };
  }
  revalidatePath("/provider/reviews");
  revalidatePath(`/listings/${listingId}`);
  return { ok: true };
}
