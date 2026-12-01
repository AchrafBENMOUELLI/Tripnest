"use server";

import { revalidatePath } from "next/cache";
import { ApiError } from "@/lib/api";
import { authApi, getToken } from "@/lib/session";

export type FavoriteResult = { ok: true } | { ok: false; needsLogin?: boolean; error: string };

/** Save (PUT) or unsave (DELETE) a listing. Both are idempotent in the API. */
export async function setFavorite(listingId: number, saved: boolean): Promise<FavoriteResult> {
  if (!(await getToken())) return { ok: false, needsLogin: true, error: "Sign in to save places." };
  try {
    await authApi(`/users/me/favorites/${listingId}`, { method: saved ? "PUT" : "DELETE" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return { ok: false, needsLogin: true, error: "Sign in to save places." };
    return { ok: false, error: "We couldn't update your favorites." };
  }
  revalidatePath("/favorites");
  return { ok: true };
}
