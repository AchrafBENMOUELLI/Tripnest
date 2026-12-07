"use server";

import { actionMessages } from "@/i18n/action-messages";
import { revalidatePath } from "@/i18n/revalidate";
import { api, ApiError } from "@/lib/api";
import { translateApiError } from "@/lib/api-errors";
import { authApi } from "@/lib/session";

export type ResendResult = { ok: true } | { ok: false; error: string };
export type ConfirmResult = "confirmed" | "invalid" | "failed";

/** The banner's "Send again": a new link, written in the page's language. Once a minute at most (the API says how long to wait). */
export async function resendVerification(): Promise<ResendResult> {
  const m = await actionMessages();
  try {
    await authApi("/auth/verify-email/resend", { method: "POST", body: JSON.stringify({ lang: m.lang }) });
    return { ok: true };
  } catch (e) {
    const known = e instanceof ApiError ? translateApiError(e.message, m.apiErrors) : null;
    return { ok: false, error: known ?? m.verifyEmail.resendFailed };
  }
}

/** The link from the email. Works signed out too; the banner disappears for whoever is signed in. */
export async function confirmEmail(token: string): Promise<ConfirmResult> {
  try {
    await api("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) });
  } catch (e) {
    return e instanceof ApiError && e.status === 400 ? "invalid" : "failed";
  }
  revalidatePath("/", "layout");
  return "confirmed";
}
