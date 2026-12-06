import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";

/** Seasonal prices on the host's edit page: checked here first, then sent to the API, with its refusals in the host's words. */
const authApi = vi.fn();
vi.mock("@/lib/session", () => ({ authApi }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { addSeason } = await import("./seasons");
const { en } = await import("@/i18n/messages/en");
const summer = { name: " Summer ", startDate: "2027-07-01", endDate: "2027-08-31", price: "240" };

afterEach(() => authApi.mockReset());

describe("addSeason", () => {
  it("sends a valid season to the API, name trimmed and price as a number", async () => {
    authApi.mockResolvedValue({ id: 1 });
    await expect(addSeason(2, summer)).resolves.toEqual({ ok: true });
    expect(authApi).toHaveBeenCalledWith("/listings/2/seasons", {
      method: "POST",
      body: JSON.stringify({ name: "Summer", startDate: "2027-07-01", endDate: "2027-08-31", price: 240 }),
    });
  });

  it("refuses an empty name, missing dates, dates in the wrong order and a price of 0, without calling the API", async () => {
    expect(await addSeason(2, { ...summer, name: "  " })).toEqual({ ok: false, error: en.seasons.errorName });
    expect(await addSeason(2, { ...summer, endDate: "" })).toEqual({ ok: false, error: en.seasons.errorDates });
    expect(await addSeason(2, { ...summer, endDate: "2027-06-30" })).toEqual({ ok: false, error: en.seasons.errorOrder });
    expect(await addSeason(2, { ...summer, price: "0" })).toEqual({ ok: false, error: en.seasons.errorPrice });
    expect(authApi).not.toHaveBeenCalled();
  });

  it("names the season it overlaps", async () => {
    authApi.mockRejectedValue(new ApiError(409, 'These dates overlap the season "Holidays"'));
    expect(await addSeason(2, summer)).toEqual({ ok: false, error: en.seasons.overlap("Holidays") });
  });
});
