"use server";

import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { listingsHref, type ListingFilters } from "@/lib/search-params";

export type AiSearchState = { error: string; query: string } | null;

/**
 * "Describe it" search: the API's local AI turns the sentence into filters, then we open the results.
 * The filters show as chips there, so the traveler sees what was understood and can remove any.
 */
export async function searchInWords(_prev: AiSearchState, formData: FormData): Promise<AiSearchState> {
  const query = String(formData.get("query") ?? "").trim();
  if (query.length < 3) return { error: "Describe your trip in a few words.", query };

  let filters: Record<string, string | number>;
  try {
    ({ filters } = await api<{ filters: Record<string, string | number> }>("/ai/search", {
      method: "POST",
      body: JSON.stringify({ query: query.slice(0, 300) }),
    }));
  } catch (e) {
    const off = e instanceof ApiError && e.status === 503;
    return {
      error: off
        ? "Search by description is off right now. Use Stays or Experiences to search with filters."
        : "We couldn't read that search. Try other words, or use Stays or Experiences.",
      query,
    };
  }

  const asStrings: ListingFilters = Object.fromEntries(Object.entries(filters).map(([key, value]) => [key, String(value)]));
  redirect(listingsHref(asStrings));
}
