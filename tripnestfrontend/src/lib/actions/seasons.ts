"use server";

import { actionMessages } from "@/i18n/action-messages";
import { revalidatePath } from "@/i18n/revalidate";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/session";

export type SeasonResult = { ok: true } | { ok: false; error: string };

export type SeasonInput = { name: string; startDate: string; endDate: string; price: string };

/** Adds a seasonal price to one of the host's stays (first and last night included). Same rules as the API. */
export async function addSeason(listingId: number, input: SeasonInput): Promise<SeasonResult> {
  const t = (await actionMessages()).seasons;
  const name = input.name.trim();
  const price = Number(input.price);
  if (!name) return { ok: false, error: t.errorName };
  if (!input.startDate || !input.endDate) return { ok: false, error: t.errorDates };
  if (input.endDate < input.startDate) return { ok: false, error: t.errorOrder };
  if (!input.price || !(price > 0) || price > 100_000) return { ok: false, error: t.errorPrice };
  try {
    await authApi(`/listings/${listingId}/seasons`, {
      method: "POST",
      body: JSON.stringify({ name, startDate: input.startDate, endDate: input.endDate, price }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      // 'These dates overlap the season "Summer"'
      return { ok: false, error: t.overlap(/"(.*)"/.exec(e.message)?.[1] ?? "") };
    }
    if (e instanceof ApiError && e.status === 400 && e.message.includes("already over")) return { ok: false, error: t.errorPast };
    return { ok: false, error: t.failed };
  }
  revalidatePath(`/provider/listings/${listingId}/edit`);
  return { ok: true };
}

export async function removeSeason(listingId: number, seasonId: number): Promise<SeasonResult> {
  try {
    await authApi(`/listings/${listingId}/seasons/${seasonId}`, { method: "DELETE" });
  } catch {
    return { ok: false, error: (await actionMessages()).seasons.failed };
  }
  revalidatePath(`/provider/listings/${listingId}/edit`);
  return { ok: true };
}
