import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** Saving a listing. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { setFavorite } = await import("./favorites");

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

it("saves with PUT and unsaves with DELETE", async () => {
  expect(await setFavorite(2, true)).toEqual({ ok: true });
  expect(authApi).toHaveBeenLastCalledWith("/users/me/favorites/2", { method: "PUT" });
  await setFavorite(2, false);
  expect(authApi).toHaveBeenLastCalledWith("/users/me/favorites/2", { method: "DELETE" });
});

it("asks to sign in when signed out or when the session has expired", async () => {
  const signIn = { ok: false, needsLogin: true, error: en.favorites.signIn };
  authApi.mockRejectedValueOnce(new ApiError(401, "Unauthorized"));
  expect(await setFavorite(2, true)).toEqual(signIn);
  getToken.mockResolvedValue(null);
  expect(await setFavorite(2, true)).toEqual(signIn);
});

it("says it failed", async () => {
  authApi.mockRejectedValue(new Error("network"));
  expect(await setFavorite(2, true)).toEqual({ ok: false, error: en.favorites.failed });
});
