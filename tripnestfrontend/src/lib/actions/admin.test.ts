import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";

/** The admin's actions: bad input is refused before the API, and only its 400/409 messages are shown. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { createCountry, createDestination, deleteCountry, deleteDestination, deleteUser, setUserRole, turnOffTwoFactor, updateCountry, updateDestination } = await import("./admin");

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

const country = { name: "Côte d'Ivoire", code: "ci", currency: "xof" };
const destination = { name: "Sidi Bou Saïd", region: "Tunis", description: "Blue doors above the sea.", imageUrl: "", countryId: "3" };

describe("actions on a user or a place", () => {
  const cases = [
    { name: "setUserRole", run: () => setUserRole(4, "PROVIDER"), path: "/users/4/role", method: "PATCH" },
    { name: "deleteUser", run: () => deleteUser(4), path: "/users/4", method: "DELETE" },
    { name: "turnOffTwoFactor", run: () => turnOffTwoFactor(4), path: "/users/4/two-factor", method: "DELETE" },
    { name: "deleteCountry", run: () => deleteCountry(4), path: "/countries/4", method: "DELETE" },
    { name: "deleteDestination", run: () => deleteDestination(4), path: "/destinations/4", method: "DELETE" },
  ];

  it.each(cases)("$name calls the API and refreshes the page", async ({ run, path, method }) => {
    expect(await run()).toEqual({ ok: true });
    expect(authApi).toHaveBeenCalledWith(path, expect.objectContaining({ method }));
    expect(revalidatePath).toHaveBeenCalled();
  });

  it.each(cases)("$name shows a 409 message, but hides a server error", async ({ run }) => {
    authApi.mockRejectedValueOnce(new ApiError(409, "It still has listings"));
    expect(await run()).toEqual({ ok: false, error: "It still has listings" });
    authApi.mockRejectedValueOnce(new ApiError(500, "SQL details"));
    expect(await run()).toEqual({ ok: false, error: expect.stringMatching(/^We couldn't/) });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("createCountry", () => {
  it("sends capital codes and a URL name without accents", async () => {
    expect(await createCountry(undefined, form(country))).toEqual({ ok: true });
    expect(sent()).toEqual({ name: "Côte d'Ivoire", code: "CI", currency: "XOF", slug: "cote-d-ivoire" });
  });

  it.each([
    [{ name: "x" }, "name"],
    [{ code: "TUN" }, "2 letters"],
    [{ currency: "T1" }, "3 letters"],
  ])("refuses %o without calling the API", async (change, error) => {
    const state = await createCountry(undefined, form({ ...country, ...change }));
    expect(state?.error).toContain(error);
    expect(authApi).not.toHaveBeenCalled();
  });

  it("keeps the typed values when the API refuses", async () => {
    authApi.mockRejectedValue(new ApiError(409, "This country already exists"));
    expect(await createCountry(undefined, form(country))).toMatchObject({ error: "This country already exists", values: { code: "CI" } });
  });
});

describe("createDestination", () => {
  it("sends the country as a number, and the photo only when there is one", async () => {
    expect(await createDestination(undefined, form(destination))).toEqual({ ok: true });
    expect(sent()).toEqual({ name: "Sidi Bou Saïd", slug: "sidi-bou-said", region: "Tunis", description: "Blue doors above the sea.", countryId: 3 });
    authApi.mockClear();
    await createDestination(undefined, form({ ...destination, imageUrl: "https://x.test/a.jpg" }));
    expect(sent().imageUrl).toBe("https://x.test/a.jpg");
  });

  it.each([
    [{ name: "" }, "name"],
    [{ region: "" }, "region"],
    [{ description: "short" }, "10 characters"],
    [{ countryId: "" }, "country"],
  ])("refuses %o without calling the API", async (change, error) => {
    expect((await createDestination(undefined, form({ ...destination, ...change })))?.error).toContain(error);
    expect(authApi).not.toHaveBeenCalled();
  });

  it("has a message for a server error", async () => {
    authApi.mockRejectedValue(new Error("network"));
    expect((await createDestination(undefined, form(destination)))?.error).toBe("We couldn't add this destination.");
  });
});

describe("updateCountry and updateDestination", () => {
  it("save the changes, never the URL name", async () => {
    expect(await updateCountry(2, undefined, form({ name: "Tunisia", currency: "tnd" }))).toEqual({ ok: true });
    expect(sent()).toEqual({ name: "Tunisia", currency: "TND" });
    authApi.mockClear();
    expect(await updateDestination(5, undefined, form(destination))).toEqual({ ok: true });
    expect(sent()).toEqual({ name: "Sidi Bou Saïd", region: "Tunis", description: "Blue doors above the sea." });
  });

  it("refuse bad values without calling the API", async () => {
    expect((await updateCountry(2, undefined, form({ name: "", currency: "TND" })))?.error).toContain("name");
    expect((await updateCountry(2, undefined, form({ name: "Tunisia", currency: "T" })))?.error).toContain("3 letters");
    for (const [change, error] of [
      [{ name: "" }, "name"],
      [{ region: "" }, "region"],
      [{ description: "short" }, "10 characters"],
      [{ imageUrl: "javascript:alert(1)" }, "https://"],
    ] as const) {
      expect((await updateDestination(5, undefined, form({ ...destination, ...change })))?.error).toContain(error);
    }
    expect(authApi).not.toHaveBeenCalled();
  });

  it("have a message for a server error", async () => {
    authApi.mockRejectedValue(new ApiError(500, "SQL details"));
    expect((await updateCountry(2, undefined, form({ name: "Tunisia", currency: "TND" })))?.error).toBe("We couldn't save this country.");
    expect((await updateDestination(5, undefined, form(destination)))?.error).toBe("We couldn't save this destination.");
  });
});
