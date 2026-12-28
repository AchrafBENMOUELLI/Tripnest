import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** The profile form. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { updateProfile } = await import("./profile");

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};
/** The JSON the action sent to the API. */
const sent = () => JSON.parse((authApi.mock.calls[0][1] as RequestInit).body as string);

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

const t = en.profile;
const me = { firstName: " Emma ", lastName: "Schmidt", phone: "", avatarUrl: "" };

it("saves the profile, with empty fields cleared", async () => {
  expect(await updateProfile(undefined, form(me))).toEqual({ ok: true });
  expect(sent()).toEqual({ firstName: "Emma", lastName: "Schmidt", phone: null, avatarUrl: null });
  expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
});

it.each([
  [{ lastName: "" }, t.errorNames],
  [{ phone: "1".repeat(31) }, t.errorPhone],
  [{ avatarUrl: "javascript:alert(1)" }, t.errorPhoto],
])("refuses %o without calling the API", async (change, error) => {
  expect(await updateProfile(undefined, form({ ...me, ...change }))).toEqual({ error });
  expect(authApi).not.toHaveBeenCalled();
});

it("says it failed", async () => {
  authApi.mockRejectedValue(new ApiError(500, "SQL details"));
  expect(await updateProfile(undefined, form(me))).toEqual({ error: t.errorSave });
});
