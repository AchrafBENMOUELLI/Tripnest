import type { Messages } from "@/i18n/messages";

/**
 * Toasts that must survive a page change. A Server Action that redirects can't show a toast itself:
 * it calls flash(key) (src/lib/flash.ts), the cookie rides along with the redirect, and the
 * <Toaster> on the next page shows the matching text and deletes the cookie.
 */
export const FLASH_COOKIE = "tn_flash";

export const FLASH_KEYS = [
  "signedIn",
  "accountCreated",
  "passwordChanged",
  "listingCreated",
  "listingUpdated",
  "tripCreated",
  "tripSaved",
  "tripDeleted",
  "leftTrip",
] as const;

export type FlashKey = (typeof FLASH_KEYS)[number];

export function isFlashKey(value: unknown): value is FlashKey {
  return typeof value === "string" && (FLASH_KEYS as readonly string[]).includes(value);
}

/** The flash value in a cookie header ("a=1; tn_flash=signedIn"), if any. */
export function readFlash(cookieHeader: string): FlashKey | null {
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === FLASH_COOKIE) {
      const value = decodeURIComponent(rest.join("="));
      return isFlashKey(value) ? value : null;
    }
  }
  return null;
}

/** The text of a flash toast, in the page's language. */
export function flashText(key: FlashKey, m: Messages): string {
  switch (key) {
    case "signedIn":
      return m.toasts.signedIn;
    case "accountCreated":
      return m.toasts.accountCreated;
    case "passwordChanged":
      return m.auth.passwordChanged;
    case "listingCreated":
      return m.host.created;
    case "listingUpdated":
      return m.host.updated;
    case "tripCreated":
      return m.toasts.tripCreated;
    case "tripSaved":
      return m.toasts.tripSaved;
    case "tripDeleted":
      return m.toasts.tripDeleted;
    case "leftTrip":
      return m.toasts.leftTrip;
  }
}
