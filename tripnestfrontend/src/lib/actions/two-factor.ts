"use server";

import QRCode from "qrcode";
import { revalidatePath } from "@/i18n/revalidate";
import { actionMessages } from "@/i18n/action-messages";
import { ApiError } from "@/lib/api";
import { translateApiError } from "@/lib/api-errors";
import { authApi } from "@/lib/session";

type Failed = { ok: false; error: string };
export type SetupResult = { ok: true; secret: string; qrCode: string } | Failed;
export type CodesResult = { ok: true; recoveryCodes: string[] } | Failed;
export type DoneResult = { ok: true } | Failed;

/** The API's message in the page's language, else a generic one. */
async function failed(e: unknown): Promise<Failed> {
  const m = await actionMessages();
  const known = e instanceof ApiError ? translateApiError(e.message, m.apiErrors) : null;
  return { ok: false, error: known ?? m.profile.twoFactor.errorFailed };
}

/** 6 digits (spaces allowed) is a code from the app; anything else is taken as a recovery code. */
function secondFactor(input: string) {
  const digits = input.replace(/\s/g, "");
  return /^\d{6}$/.test(digits) ? { code: digits } : { recoveryCode: input.trim() };
}

/**
 * Step 1 of turning it on: a new secret, and its QR code as an image (an SVG data URL drawn
 * here on the server, so the page shows a picture rather than markup).
 */
export async function startTwoFactor(): Promise<SetupResult> {
  try {
    const { secret, uri } = await authApi<{ secret: string; uri: string }>("/auth/two-factor/setup", { method: "POST" });
    const svg = await QRCode.toString(uri, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    return { ok: true, secret, qrCode: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}` };
  } catch (e) {
    return failed(e);
  }
}

/** Step 2: the first code from the app turns it on; the recovery codes come back once. */
export async function confirmTwoFactor(code: string): Promise<CodesResult> {
  const digits = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(digits)) return { ok: false, error: (await actionMessages()).profile.twoFactor.errorCode };
  try {
    const { recoveryCodes } = await authApi<{ recoveryCodes: string[] }>("/auth/two-factor/confirm", {
      method: "POST",
      body: JSON.stringify({ code: digits }),
    });
    revalidatePath("/profile");
    return { ok: true, recoveryCodes };
  } catch (e) {
    return failed(e);
  }
}

export async function disableTwoFactor(code: string): Promise<DoneResult> {
  if (!code.trim()) return { ok: false, error: (await actionMessages()).profile.twoFactor.errorMissing };
  try {
    await authApi("/auth/two-factor/disable", { method: "POST", body: JSON.stringify(secondFactor(code)) });
    revalidatePath("/profile");
    return { ok: true };
  } catch (e) {
    return failed(e);
  }
}

export async function makeRecoveryCodes(code: string): Promise<CodesResult> {
  if (!code.trim()) return { ok: false, error: (await actionMessages()).profile.twoFactor.errorMissing };
  try {
    const { recoveryCodes } = await authApi<{ recoveryCodes: string[] }>("/auth/two-factor/recovery-codes", {
      method: "POST",
      body: JSON.stringify(secondFactor(code)),
    });
    revalidatePath("/profile");
    return { ok: true, recoveryCodes };
  } catch (e) {
    return failed(e);
  }
}
