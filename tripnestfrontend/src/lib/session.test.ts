import { beforeEach, describe, expect, it, vi } from "vitest";

/** The session: its cookies, and the API called with them. */
const jar = new Map<string, string>();
const set = vi.fn((name: string, value: string, options: object) => void (options && jar.set(name, value)));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set,
    delete: (name: string) => jar.delete(name),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));
const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const { authApi, clearSession, getCurrentUser, getFavoriteIds, getToken, pageApi, ROLE_COOKIE, safeNext, setSession, TOKEN_COOKIE } = await import("./session");

beforeEach(() => {
  jar.clear();
  set.mockClear();
  fetchMock.mockReset();
});

it("keeps the token in a cookie browser code can't read, until sign-out", async () => {
  await setSession("abc", "TRAVELER", 3600);
  expect(set).toHaveBeenCalledWith(TOKEN_COOKIE, "abc", expect.objectContaining({ httpOnly: true, sameSite: "lax", maxAge: 3600 }));
  expect(jar.get(ROLE_COOKIE)).toBe("TRAVELER");
  expect(await getToken()).toBe("abc");
  await clearSession();
  expect(await getToken()).toBeNull();
  expect(jar.size).toBe(0);
});

describe("signed in", () => {
  beforeEach(() => jar.set(TOKEN_COOKIE, "abc"));

  it("sends the token with each call", async () => {
    fetchMock.mockResolvedValue(answer({ id: 1 }));
    expect(await authApi("/trips")).toEqual({ id: 1 });
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Authorization: "Bearer abc" });
  });

  it("reads the user, and counts an expired token as signed out", async () => {
    fetchMock.mockResolvedValueOnce(answer({ id: 1 }));
    expect(await getCurrentUser()).toEqual({ id: 1 });
    fetchMock.mockResolvedValueOnce(answer({}, 401));
    expect(await getCurrentUser()).toBeNull();
    fetchMock.mockResolvedValueOnce(answer({ message: "down" }, 500));
    await expect(getCurrentUser()).rejects.toThrow("down");
  });

  it("reads the saved listings, or none when it fails", async () => {
    fetchMock.mockResolvedValueOnce(answer([{ listingId: 2 }, { listingId: 5 }]));
    expect(await getFavoriteIds()).toEqual(new Set([2, 5]));
    fetchMock.mockRejectedValueOnce(new Error("network"));
    expect(await getFavoriteIds()).toEqual(new Set());
  });

  it("lets a page's other errors through", async () => {
    fetchMock.mockResolvedValue(answer({ message: "Trip not found" }, 404));
    await expect(pageApi("/trips/9", "/trips/9")).rejects.toThrow("Trip not found");
  });
});

it("signed out: never calls the API, and a page goes to sign-in then back", async () => {
  expect(await getCurrentUser()).toBeNull();
  expect(await getFavoriteIds()).toEqual(new Set());
  await expect(pageApi("/trips", "/trips?a=1")).rejects.toThrow("NEXT_REDIRECT /login?next=%2Ftrips%3Fa%3D1");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("safeNext only accepts paths on this website", () => {
  expect(safeNext("/trips/9")).toBe("/trips/9");
  for (const bad of ["//evil.test", "/\\evil.test", "https://evil.test", "", null]) expect(safeNext(bad)).toBe("/");
  expect(safeNext(null, "/home")).toBe("/home");
});
