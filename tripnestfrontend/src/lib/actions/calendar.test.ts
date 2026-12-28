import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** The host closes and reopens days on a listing. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { closeDays, reopenDays } = await import("./calendar");
/** The JSON the action sent to the API. */
const sent = () => JSON.parse((authApi.mock.calls[0][1] as RequestInit).body as string);

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

const t = en.calendar;

describe("closeDays", () => {
  it("sends the days, and a reason only when there is one", async () => {
    expect(await closeDays(2, "2027-01-01", "2027-01-03", " ")).toEqual({ ok: true });
    expect(sent()).toEqual({ startDate: "2027-01-01", endDate: "2027-01-03" });
    authApi.mockClear();
    await closeDays(2, "2027-01-01", "2027-01-03", " Repairs ");
    expect(sent().reason).toBe("Repairs");
  });

  it("refuses missing or reversed dates without calling the API", async () => {
    expect(await closeDays(2, "", "2027-01-03", "")).toEqual({ ok: false, error: t.errorDates });
    expect(await closeDays(2, "2027-01-04", "2027-01-03", "")).toEqual({ ok: false, error: t.errorOrder });
    expect(authApi).not.toHaveBeenCalled();
  });

  it.each([
    [409, t.errorBooked],
    [400, t.errorPast],
    [500, t.failed],
  ])("explains a %i", async (status, error) => {
    authApi.mockRejectedValue(new ApiError(status, "x"));
    expect(await closeDays(2, "2027-01-01", "2027-01-03", "")).toEqual({ ok: false, error });
  });
});

it("reopenDays removes the closed days, or says it failed", async () => {
  expect(await reopenDays(2, 8)).toEqual({ ok: true });
  expect(authApi).toHaveBeenCalledWith("/listings/2/blocks/8", { method: "DELETE" });
  authApi.mockRejectedValue(new Error("network"));
  expect(await reopenDays(2, 8)).toEqual({ ok: false, error: t.failed });
});
