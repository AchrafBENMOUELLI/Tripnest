"use server";

import { revalidatePath } from "@/i18n/revalidate";
import { actionMessages } from "@/i18n/action-messages";
import { ApiError } from "@/lib/api";
import { authApi, getToken } from "@/lib/session";

export type FavoriteResult = { ok: true } | { ok: false; needsLogin?: boolean; error: string };

/** Save (PUT) or unsave (DELETE) a listing. Both are idempotent in the API. */
export async function setFavorite(listingId: number, saved: boolean): Promise<FavoriteResult> {
  const t = (await actionMessages()).favorites;
  if (!(await getToken())) return { ok: false, needsLogin: true, error: t.signIn };
  try {
    await authApi(`/users/me/favorites/${listingId}`, { method: saved ? "PUT" : "DELETE" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return { ok: false, needsLogin: true, error: t.signIn };
    return { ok: false, error: t.failed };
  }
  revalidatePath("/favorites");
  return { ok: true };
}
