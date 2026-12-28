import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** Confirming the email: a new link, and the link itself. */
const authApi = vi.fn();
const revalidatePath = vi.fn();
const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
vi.mock("@/lib/session", () => ({ authApi }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { confirmEmail, resendVerification } = await import("./email-verification");

beforeEach(() => {
  authApi.mockReset();
  fetchMock.mockReset();
  revalidatePath.mockReset();
});

it("asks for a new link in the page's language", async () => {
  expect(await resendVerification()).toEqual({ ok: true });
  expect(authApi).toHaveBeenCalledWith("/auth/verify-email/resend", { method: "POST", body: JSON.stringify({ lang: "en" }) });
});

it("says how long to wait, or that it failed", async () => {
  authApi.mockRejectedValueOnce(new ApiError(429, "A link was just sent. Try again in 40 seconds"));
  expect(await resendVerification()).toEqual({ ok: false, error: en.apiErrors.resendTooSoon(40) });
  authApi.mockRejectedValueOnce(new Error("network"));
  expect(await resendVerification()).toEqual({ ok: false, error: en.verifyEmail.resendFailed });
});

it("confirms the email, and tells a bad link from a failure", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  expect(await confirmEmail("abc")).toBe("confirmed");
  expect(revalidatePath).toHaveBeenCalledTimes(1);
  fetchMock.mockResolvedValueOnce(new Response("{}", { status: 400 }));
  expect(await confirmEmail("abc")).toBe("invalid");
  fetchMock.mockRejectedValueOnce(new Error("network"));
  expect(await confirmEmail("abc")).toBe("failed");
  expect(revalidatePath).toHaveBeenCalledTimes(1);
});
