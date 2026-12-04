import { afterEach, describe, expect, it, vi } from "vitest";

/** "Describe it": the sentence goes to the API's local AI, and the results open with its filters. */
const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`); // like Next: redirect() stops the action
});
vi.mock("next/navigation", () => ({ redirect }));
// The language comes from a cookie in a real request; these tests read the English texts.
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { searchInWords } = await import("./ai-search");

const form = (query: string) => {
  const data = new FormData();
  data.set("query", query);
  return data;
};
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => {
  vi.unstubAllGlobals();
  redirect.mockClear();
});

describe("searchInWords", () => {
  it("opens the results with the filters the AI understood", async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer({ filters: { type: "STAY", country: "morocco", guests: 2, checkIn: "2027-05-10" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchInWords(null, form("  a riad in morocco for 2 from 10 may  "))).rejects.toThrow("NEXT_REDIRECT");

    expect(redirect).toHaveBeenCalledWith("/listings?type=STAY&country=morocco&checkIn=2027-05-10&guests=2");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/ai\/search$/);
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ query: "a riad in morocco for 2 from 10 may" }) });
  });

  it("asks for a few words before calling the AI", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(searchInWords(null, form(" hi "))).resolves.toEqual({ error: "Describe your trip in a few words.", query: "hi" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when the AI is off, and keeps what was typed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer({ message: "AI search is turned off" }, 503)));
    const state = await searchInWords(null, form("a riad in Marrakech"));
    expect(state).toEqual({ error: expect.stringContaining("off right now"), query: "a riad in Marrakech" });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("asks for other words on any other failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED")));
    const state = await searchInWords(null, form("a riad in Marrakech"));
    expect(state?.error).toContain("Try other words");
  });
});
