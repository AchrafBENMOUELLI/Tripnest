import { afterEach, describe, expect, it, vi } from "vitest";

/** The API client every page uses: requests, error messages, and the dev-only delay that shows the skeletons. */
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** A fresh copy of the module, so it reads the environment set by the test. */
async function load(env: Record<string, string> = {}) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  return import("./api");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("api", () => {
  it("calls the API with JSON headers and returns the parsed body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ id: 1 }));
    vi.stubGlobal("fetch", fetchMock);
    const { api, API_URL } = await load();

    await expect(api("/listings/1", { headers: { Authorization: "Bearer t" } })).resolves.toEqual({ id: 1 });
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/listings/1`, {
      headers: { "Content-Type": "application/json", Authorization: "Bearer t" },
    });
  });

  it("returns nothing for 204 No Content", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    const { api } = await load();
    await expect(api("/reviews/1", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("throws an ApiError with the API's message, validation messages joined", async () => {
    const { api, ApiError } = await load();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ message: ["guests too high", "dates invalid"] }, 400)));
    const error = await api("/bookings").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, message: "guests too high, dates invalid" });

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ message: "Listing not found" }, 404)));
    await expect(api("/listings/9")).rejects.toMatchObject({ status: 404, message: "Listing not found" });
  });

  it("still gives a useful message when the error body isn't JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Bad gateway", { status: 502 })));
    const { api } = await load();
    await expect(api("/listings")).rejects.toMatchObject({ status: 502, message: "API 502: /listings" });
  });
});

describe("tryApi", () => {
  it("returns null instead of throwing, so one failing section doesn't break a page", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ message: "boom" }, 500)));
    const { tryApi } = await load();
    await expect(tryApi("/destinations")).resolves.toBeNull();
  });
});

describe("DEMO_DELAY_MS (development only)", () => {
  it("slows page reads by that much, but never form submissions", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json({})));
    vi.stubGlobal("fetch", fetchMock);
    const { api } = await load({ DEMO_DELAY_MS: "1500", NODE_ENV: "development" });

    const read = api("/listings");
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchMock).not.toHaveBeenCalled(); // still waiting
    await vi.advanceTimersByTimeAsync(500);
    await read;
    expect(fetchMock).toHaveBeenCalledOnce();

    await api("/bookings", { method: "POST", body: "{}" }); // no timer to advance: sent straight away
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("is ignored in production builds", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json({})));
    vi.stubGlobal("fetch", fetchMock);
    const { api } = await load({ DEMO_DELAY_MS: "1500", NODE_ENV: "production" });
    await api("/listings");
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
