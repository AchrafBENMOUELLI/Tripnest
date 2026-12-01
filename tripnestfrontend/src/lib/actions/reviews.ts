"use server";

import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/session";

export type ReviewResult = { ok: true } | { ok: false; error: string };

export async function createReview(listingId: number, rating: number, comment: string): Promise<ReviewResult> {
  const text = comment.trim();
  if (!(rating >= 1 && rating <= 5)) return { ok: false, error: "Choose a rating from 1 to 5 stars." };
  if (text.length < 3) return { ok: false, error: "Write a few words about your experience." };
  try {
    await authApi("/reviews", { method: "POST", body: JSON.stringify({ listingId, rating, comment: text }) });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return { ok: false, error: "You've already reviewed this listing." };
    if (e instanceof ApiError && (e.status === 403 || e.status === 400)) return { ok: false, error: e.message };
    return { ok: false, error: "We couldn't post your review. Please try again." };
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
    return { ok: false, error: "We couldn't delete this review." };
  }
  revalidatePath("/admin/reviews");
  revalidatePath("/listings/[id]", "page"); // the listing page shows reviews and the rating
  return { ok: true };
}
