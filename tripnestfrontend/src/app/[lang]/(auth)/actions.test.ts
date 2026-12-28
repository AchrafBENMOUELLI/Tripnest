import { beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/messages/en";

/** Signing in (with or without a code), signing up and resetting a password. */
const setSession = vi.fn();
const clearSession = vi.fn();
const flash = vi.fn();
const requestHeaders = new Headers();
vi.mock("@/lib/session", () => ({
  setSession,
  clearSession,
  safeNext: (next: unknown) => (typeof next === "string" && next ? next : "/"), // tested in session.test.ts
}));
vi.mock("@/lib/flash", () => ({ flash }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`); // like Next: redirect() stops the action
  },
}));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});
const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

const { login, logout, register, requestPasswordReset, resetPassword } = await import("./actions");

const t = en.auth.errors;
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const refuse = (status: number, message = "x") => fetchMock.mockResolvedValueOnce(answer({ message }, status));
const session = (role: string) => ({ accessToken: "abc", expiresIn: 3600, user: { role } });
const sent = () => JSON.parse(fetchMock.mock.calls[0][1].body);
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  requestHeaders.delete("x-forwarded-for");
});

describe("login, the password step", () => {
  const typed = { email: " emma@example.com ", password: "example-password" };

  it.each([
    ["TRAVELER", "", "/"],
    ["PROVIDER", "", "/provider/dashboard"],
    ["ADMIN", "", "/admin/users"],
    ["PROVIDER", "/trips", "/trips"],
  ])("signs in a %s (next: %s) and opens %s", async (role, next, page) => {
    fetchMock.mockResolvedValue(answer(session(role)));
    await expect(login(undefined, form({ ...typed, next }))).rejects.toThrow(new Error(`NEXT_REDIRECT ${page}`));
    expect(sent()).toEqual({ email: "emma@example.com", password: "example-password" });
    expect(setSession).toHaveBeenCalledWith("abc", role, 3600);
  });

  it("passes on the visitor's address, for the API's sign-in limit", async () => {
    requestHeaders.set("x-forwarded-for", "203.0.113.5");
    refuse(401);
    await login(undefined, form(typed));
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ "X-Forwarded-For": "203.0.113.5" });
  });

  it("asks for a code when two-step sign-in is on, without a session yet", async () => {
    fetchMock.mockResolvedValue(answer({ twoFactorRequired: true, challenge: "c1" }));
    expect(await login(undefined, form(typed))).toEqual({ challenge: "c1", values: { email: "emma@example.com" } });
    expect(setSession).not.toHaveBeenCalled();
  });

  it("explains each refusal, and never sends the password back", async () => {
    const values = { email: "emma@example.com" };
    expect(await login(undefined, form({ email: "emma@example.com" }))).toEqual({ error: t.loginMissing, values });
    expect(fetchMock).not.toHaveBeenCalled();
    refuse(401);
    expect(await login(undefined, form(typed))).toEqual({ error: t.loginWrong, values });
    refuse(429, "Too many failed sign-ins. Try again in 30 seconds");
    expect(await login(undefined, form(typed))).toEqual({ error: en.apiErrors.tooManySignIns(30), values });
    refuse(500);
    expect(await login(undefined, form(typed))).toEqual({ error: t.loginFailed, values });
  });

  it("starts again with another account", async () => {
    expect(await login(undefined, form({ ...typed, intent: "restart", challenge: "c1" }))).toEqual({ values: { email: "emma@example.com" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("login, the code step", () => {
  const typed = { email: "emma@example.com", challenge: "c1", code: "123 456" };

  it("signs in with the app's code or a recovery code", async () => {
    fetchMock.mockImplementation(async () => answer(session("TRAVELER")));
    await expect(login(undefined, form(typed))).rejects.toThrow("NEXT_REDIRECT /");
    expect(sent()).toEqual({ challenge: "c1", code: "123456" });
    fetchMock.mockClear();
    await expect(login(undefined, form({ ...typed, method: "recovery", code: "aaaa-bbbb" }))).rejects.toThrow("NEXT_REDIRECT /");
    expect(sent()).toEqual({ challenge: "c1", recoveryCode: "aaaa-bbbb" });
  });

  it("stays on the code step after a wrong code", async () => {
    expect(await login(undefined, form({ ...typed, code: "" }))).toMatchObject({ challenge: "c1", error: t.codeMissing });
    refuse(401, "That code isn't right");
    expect(await login(undefined, form(typed))).toMatchObject({ challenge: "c1", error: en.apiErrors.codeWrong });
    refuse(400, "code: invalid");
    expect(await login(undefined, form(typed))).toMatchObject({ challenge: "c1", error: en.apiErrors.codeWrong });
    refuse(500);
    expect(await login(undefined, form(typed))).toMatchObject({ challenge: "c1", error: t.loginFailed });
    fetchMock.mockRejectedValueOnce(new Error("network"));
    expect(await login(undefined, form(typed))).toMatchObject({ challenge: "c1", error: t.loginFailed });
  });

  it("goes back to the password when the sign-in has expired", async () => {
    refuse(401, "This sign-in has expired");
    const state = await login(undefined, form(typed));
    expect(state?.error).toBe(en.apiErrors.signInExpired);
    expect(state?.challenge).toBeUndefined();
  });
});

describe("register", () => {
  const typed = { firstName: "Emma", lastName: "Schmidt", email: "emma@example.com", password: "example-password", role: "ADMIN" };

  it("creates the account and signs in; nobody can sign up as an admin", async () => {
    fetchMock.mockResolvedValue(answer(session("TRAVELER")));
    await expect(register(undefined, form(typed))).rejects.toThrow("NEXT_REDIRECT /");
    expect(sent()).toMatchObject({ role: "TRAVELER", lang: "en", email: "emma@example.com" });
    expect(flash).toHaveBeenCalledWith("accountCreated");
  });

  it("checks the form first", async () => {
    expect((await register(undefined, form({ ...typed, lastName: "" })))?.error).toBe(t.registerMissing);
    expect((await register(undefined, form({ ...typed, password: "short" })))?.error).toBe(t.passwordShort);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [409, t.emailTaken],
    [400, t.registerInvalid],
    [500, t.registerFailed],
  ])("explains a %i and keeps what was typed, except the password", async (status, error) => {
    refuse(status);
    const state = await register(undefined, form({ ...typed, role: "PROVIDER" }));
    expect(state).toEqual({ error, values: { firstName: "Emma", lastName: "Schmidt", email: "emma@example.com", role: "PROVIDER" } });
  });
});

it("logout clears the session", async () => {
  await expect(logout()).rejects.toThrow("NEXT_REDIRECT /");
  expect(clearSession).toHaveBeenCalled();
});

it("requestPasswordReset sends a link, or says what went wrong", async () => {
  const email = "emma@example.com";
  expect(await requestPasswordReset(undefined, form({}))).toEqual({ error: t.forgotMissing, email: "" });
  fetchMock.mockResolvedValueOnce(answer({}));
  expect(await requestPasswordReset(undefined, form({ email }))).toEqual({ sent: true, email });
  refuse(400);
  expect(await requestPasswordReset(undefined, form({ email }))).toEqual({ error: t.emailInvalid, email });
  refuse(500);
  expect(await requestPasswordReset(undefined, form({ email }))).toEqual({ error: t.forgotFailed, email });
});

describe("resetPassword", () => {
  const typed = { token: "r1", password: "example-password", confirm: "example-password" };

  it("changes the password, then opens sign-in", async () => {
    fetchMock.mockResolvedValue(answer({}));
    await expect(resetPassword(undefined, form(typed))).rejects.toThrow("NEXT_REDIRECT /login");
    expect(sent()).toEqual({ token: "r1", password: "example-password" });
  });

  it("explains each refusal", async () => {
    expect(await resetPassword(undefined, form({ ...typed, password: "short" }))).toEqual({ error: t.newPasswordShort });
    expect(await resetPassword(undefined, form({ ...typed, confirm: "other-password" }))).toEqual({ error: t.mismatch });
    expect(fetchMock).not.toHaveBeenCalled();
    refuse(400);
    expect(await resetPassword(undefined, form(typed))).toEqual({ error: t.linkExpired, expired: true });
    refuse(500);
    expect(await resetPassword(undefined, form(typed))).toEqual({ error: t.resetFailed });
  });
});
