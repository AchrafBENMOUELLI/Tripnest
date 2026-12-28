import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** Two-step sign-in on the profile page: turning it on, off, and new recovery codes. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { confirmTwoFactor, disableTwoFactor, makeRecoveryCodes, startTwoFactor } = await import("./two-factor");
/** The JSON the action sent to the API. */
const sent = () => JSON.parse((authApi.mock.calls[0][1] as RequestInit).body as string);

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

const t = en.profile.twoFactor;
const recoveryCodes = ["aaaa-bbbb"];

it("startTwoFactor gives the secret and a QR code picture", async () => {
  authApi.mockResolvedValue({ secret: "ABC", uri: "otpauth://totp/TripNest?secret=ABC" });
  const result = await startTwoFactor();
  if (!result.ok) throw new Error(result.error);
  expect(result.secret).toBe("ABC");
  const [type, data] = result.qrCode.split(",");
  expect(type).toBe("data:image/svg+xml;base64");
  expect(Buffer.from(data, "base64").toString()).toContain("<svg");
});

it("startTwoFactor explains when it is already on", async () => {
  authApi.mockRejectedValue(new ApiError(409, "Two-step sign-in is already on"));
  expect(await startTwoFactor()).toEqual({ ok: false, error: en.apiErrors.twoFactorAlreadyOn });
});

describe("confirmTwoFactor", () => {
  it("accepts a code typed with a space and gives the recovery codes", async () => {
    authApi.mockResolvedValue({ recoveryCodes });
    expect(await confirmTwoFactor("123 456")).toEqual({ ok: true, recoveryCodes });
    expect(sent()).toEqual({ code: "123456" });
  });

  it("refuses anything but 6 digits, and explains a wrong code", async () => {
    expect(await confirmTwoFactor("12345")).toEqual({ ok: false, error: t.errorCode });
    expect(authApi).not.toHaveBeenCalled();
    authApi.mockRejectedValue(new ApiError(400, "That code isn't right"));
    expect(await confirmTwoFactor("123456")).toEqual({ ok: false, error: en.apiErrors.codeWrong });
  });
});

describe("disableTwoFactor and makeRecoveryCodes", () => {
  it("send 6 digits as the app's code, anything else as a recovery code", async () => {
    expect(await disableTwoFactor("123 456")).toEqual({ ok: true });
    expect(sent()).toEqual({ code: "123456" });
    authApi.mockReset().mockResolvedValue({ recoveryCodes });
    expect(await makeRecoveryCodes(" aaaa-bbbb ")).toEqual({ ok: true, recoveryCodes });
    expect(sent()).toEqual({ recoveryCode: "aaaa-bbbb" });
  });

  it("ask for a code, and have a message for a failure", async () => {
    expect(await disableTwoFactor(" ")).toEqual({ ok: false, error: t.errorMissing });
    expect(await makeRecoveryCodes("")).toEqual({ ok: false, error: t.errorMissing });
    expect(authApi).not.toHaveBeenCalled();
    authApi.mockRejectedValue(new Error("network"));
    expect(await disableTwoFactor("123456")).toEqual({ ok: false, error: t.errorFailed });
    expect(await makeRecoveryCodes("123456")).toEqual({ ok: false, error: t.errorFailed });
  });
});
