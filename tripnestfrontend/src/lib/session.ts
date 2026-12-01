import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Role, User } from "@/types";

/**
 * The API's access token lives in an httpOnly cookie: browser JavaScript can't read it,
 * only the Next.js server, which sends it to the API as a Bearer token.
 * The role cookie only lets proxy.ts redirect early; the API checks the real role on every request.
 */
export const TOKEN_COOKIE = "tn_token";
export const ROLE_COOKIE = "tn_role";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function setSession(accessToken: string, role: Role, expiresInSeconds: number) {
  const store = await cookies();
  store.set(TOKEN_COOKIE, accessToken, { ...cookieOptions, maxAge: expiresInSeconds });
  store.set(ROLE_COOKIE, role, { ...cookieOptions, maxAge: expiresInSeconds });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(TOKEN_COOKIE);
  store.delete(ROLE_COOKIE);
}

export async function getToken() {
  return (await cookies()).get(TOKEN_COOKIE)?.value ?? null;
}

/** Calls the API as the signed-in user. Throws ApiError(401) when nobody is signed in. */
export async function authApi<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getToken();
  if (!token) throw new ApiError(401, "Please sign in");
  return api<T>(path, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token}` } });
}

/** The signed-in user, or null. Asks the API once per request (an expired token counts as signed out). */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  try {
    return await authApi<User>("/auth/me", { cache: "no-store" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
});

/** Only same-site paths, so ?next= can't send people to another website after sign-in. */
export function safeNext(next: unknown, fallback = "/") {
  // "//host" and "/\host" are read by browsers as another website.
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : fallback;
}

/** For signed-in pages: like authApi, but an expired or missing session goes to the sign-in page. */
export async function pageApi<T>(path: string, returnTo: string): Promise<T> {
  try {
    return await authApi<T>(path);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
    throw e;
  }
}

/** Ids of the signed-in user's saved listings (empty when signed out). Once per request. */
export const getFavoriteIds = cache(async (): Promise<Set<number>> => {
  if (!(await getToken())) return new Set();
  try {
    const favorites = await authApi<{ listingId: number }[]>("/users/me/favorites");
    return new Set(favorites.map((f) => f.listingId));
  } catch {
    return new Set();
  }
});
