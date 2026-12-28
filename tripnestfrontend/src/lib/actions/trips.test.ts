import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** Trips: saving one, putting bookings in it, and sharing it with friends. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});
const flash = vi.fn();
const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`); // like Next: redirect() stops the action
});
vi.mock("@/lib/flash", () => ({ flash }));
vi.mock("next/navigation", () => ({ redirect }));

const { deleteTrip, inviteToTrip, removeFromTrip, saveTrip, setBookingTrip } = await import("./trips");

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

const t = en.trips;
const trip = { title: "Spring in Morocco", startDate: "2027-04-01", endDate: "2027-04-08", notes: "" };

describe("saveTrip", () => {
  it("creates a trip and opens it", async () => {
    authApi.mockResolvedValue({ id: 9 });
    const data = form(trip);
    data.append("destinationIds", "1");
    data.append("destinationIds", "4");
    await expect(saveTrip(null, undefined, data)).rejects.toThrow("NEXT_REDIRECT /trips/9");
    expect(authApi).toHaveBeenCalledWith("/trips", expect.objectContaining({ method: "POST" }));
    expect(sent()).toEqual({ title: "Spring in Morocco", startDate: "2027-04-01", endDate: "2027-04-08", destinationIds: [1, 4] });
    expect(flash).toHaveBeenCalledWith("tripCreated");
  });

  it("clears the notes when they are emptied on an update", async () => {
    authApi.mockResolvedValue({ id: 9 });
    await expect(saveTrip(9, undefined, form(trip))).rejects.toThrow("NEXT_REDIRECT /trips/9");
    expect(authApi).toHaveBeenCalledWith("/trips/9", expect.objectContaining({ method: "PATCH" }));
    expect(sent().notes).toBe("");
    expect(flash).toHaveBeenCalledWith("tripSaved");
  });

  it.each([
    [{ title: "x" }, t.form.errorName],
    [{ endDate: "" }, t.form.errorDates],
    [{ endDate: "2027-03-01" }, t.form.errorOrder],
  ])("refuses %o without calling the API", async (change, error) => {
    expect(await saveTrip(null, undefined, form({ ...trip, ...change }))).toMatchObject({ error });
    expect(authApi).not.toHaveBeenCalled();
  });

  it("tells refused values from a failure", async () => {
    authApi.mockRejectedValueOnce(new ApiError(400, "bad"));
    expect((await saveTrip(null, undefined, form(trip)))?.error).toBe(t.form.errorCheck);
    authApi.mockRejectedValueOnce(new Error("network"));
    expect((await saveTrip(null, undefined, form(trip)))?.error).toBe(t.form.errorSave);
  });
});

describe("deleteTrip and setBookingTrip", () => {
  it("deletes a trip and goes back to the list", async () => {
    await expect(deleteTrip(9)).rejects.toThrow("NEXT_REDIRECT /trips");
    expect(authApi).toHaveBeenCalledWith("/trips/9", { method: "DELETE" });
  });

  it("takes a booking out of its trip, or says it failed", async () => {
    expect(await setBookingTrip(5, null)).toEqual({ ok: true });
    expect(sent()).toEqual({ tripId: null });
    authApi.mockRejectedValue(new Error("network"));
    expect(await setBookingTrip(5, 9)).toEqual({ ok: false, error: t.updateFailed });
  });
});

describe("inviteToTrip", () => {
  it("sends the email in small letters and gives back the friend's name", async () => {
    authApi.mockResolvedValue({ members: [{ user: { firstName: "Emma" } }] });
    expect(await inviteToTrip(9, " Emma@Example.com ")).toEqual({ ok: true, name: "Emma" });
    expect(sent()).toEqual({ email: "emma@example.com" });
  });

  it("falls back to the email when the API lists nobody", async () => {
    authApi.mockResolvedValue({ members: [] });
    expect(await inviteToTrip(9, "emma@example.com")).toEqual({ ok: true, name: "emma@example.com" });
  });

  it("refuses something that isn't an email", async () => {
    expect(await inviteToTrip(9, "emma@example")).toEqual({ ok: false, error: t.errors.email });
    expect(authApi).not.toHaveBeenCalled();
  });

  it.each([
    [404, t.errors.noAccount],
    [409, t.errors.already],
    [400, t.errors.self],
    [500, t.errors.failed],
  ])("explains a %i", async (status, error) => {
    authApi.mockRejectedValue(new ApiError(status, "x"));
    expect(await inviteToTrip(9, "emma@example.com")).toEqual({ ok: false, error });
  });
});

describe("removeFromTrip", () => {
  it("keeps the owner on the page, but sends someone who leaves back to the list", async () => {
    expect(await removeFromTrip(9, 2, false)).toEqual({ ok: true });
    expect(redirect).not.toHaveBeenCalled();
    await expect(removeFromTrip(9, 2, true)).rejects.toThrow("NEXT_REDIRECT /trips");
    expect(flash).toHaveBeenCalledWith("leftTrip");
  });

  it("says it failed", async () => {
    authApi.mockRejectedValue(new Error("network"));
    expect(await removeFromTrip(9, 2, true)).toEqual({ ok: false, error: t.errors.failed });
  });
});
