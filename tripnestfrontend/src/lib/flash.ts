import "server-only";
import { cookies } from "next/headers";
import { FLASH_COOKIE, type FlashKey } from "./flash-keys";

/**
 * Leaves a toast for the next page, from a Server Action that redirects (see flash-keys.ts).
 * Readable by the browser (not httpOnly) and short-lived: it only carries a message key.
 */
export async function flash(key: FlashKey) {
  (await cookies()).set(FLASH_COOKIE, key, { path: "/", maxAge: 60, sameSite: "lax" });
}
