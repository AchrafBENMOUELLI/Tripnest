import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** The host's listing form: checked here with the API's rules, then saved; the API's refusals land next to their field. */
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

const { deleteListing, saveListing, setListingActive } = await import("./listings");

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

const errors = en.listingForm.errors;
const stay = {
  type: "STAY", title: "Riad Dar Zitoun", description: "A quiet riad near the souks.", destinationId: "3", price: "110",
  weekendPrice: "130", cancellationPolicy: "STRICT", maxGuests: "4", address: "", imageUrls: "https://x.test/a.jpg\nhttps://x.test/b.jpg",
  latitude: "31.63", longitude: "-7.98",
};

describe("saveListing", () => {
  it("creates a stay, then opens the listings page", async () => {
    await expect(saveListing(null, undefined, form(stay))).rejects.toThrow("NEXT_REDIRECT /provider/listings");
    expect(authApi).toHaveBeenCalledWith("/listings", expect.objectContaining({ method: "POST" }));
    expect(sent()).toEqual({
      type: "STAY", title: "Riad Dar Zitoun", description: "A quiet riad near the souks.", destinationId: 3, price: 110, weekendPrice: 130,
      maxGuests: 4, cancellationPolicy: "STRICT", imageUrls: ["https://x.test/a.jpg", "https://x.test/b.jpg"], latitude: 31.63, longitude: -7.98,
    });
    expect(flash).toHaveBeenCalledWith("listingCreated");
  });

  it("clears the weekend price, address and pin when they are emptied on an update", async () => {
    await expect(saveListing(7, undefined, form({ ...stay, weekendPrice: "", latitude: "", longitude: "" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(authApi).toHaveBeenCalledWith("/listings/7", expect.objectContaining({ method: "PATCH" }));
    expect(sent()).toMatchObject({ weekendPrice: null, address: "", latitude: null, longitude: null });
    expect(sent()).not.toHaveProperty("type");
    expect(flash).toHaveBeenCalledWith("listingUpdated");
  });

  it("sends an experience's hours, and no weekend price", async () => {
    await expect(saveListing(null, undefined, form({ ...stay, type: "EXPERIENCE", durationHours: "3", cancellationPolicy: "?", latitude: "" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(sent()).toMatchObject({ type: "EXPERIENCE", durationHours: 3, cancellationPolicy: "FLEXIBLE" });
    expect(sent()).not.toHaveProperty("weekendPrice");
    expect(sent()).not.toHaveProperty("latitude");
  });

  it.each([
    [{ title: "x" }, { title: errors.title }],
    [{ description: "short" }, { description: errors.description }],
    [{ destinationId: "" }, { destinationId: errors.destination }],
    [{ price: "0" }, { price: errors.price }],
    [{ weekendPrice: "-1" }, { weekendPrice: errors.weekendPrice }],
    [{ maxGuests: "2.5" }, { maxGuests: errors.guests }],
    [{ type: "EXPERIENCE", durationHours: "73" }, { durationHours: errors.hours }],
    [{ address: "a".repeat(201) }, { address: errors.address }],
    [{ imageUrls: "https://x.test/a.jpg ".repeat(21) }, { imageUrls: errors.tooManyPhotos }],
    [{ imageUrls: "not-a-link" }, { imageUrls: errors.badLink }],
    [{ imageUrls: "ftp://x.test/a.jpg" }, { imageUrls: errors.badLink }],
  ])("refuses %o next to its field, without calling the API", async (change, fieldErrors) => {
    expect(await saveListing(null, undefined, form({ ...stay, ...change }))).toMatchObject({ error: errors.fix, fieldErrors });
    expect(authApi).not.toHaveBeenCalled();
  });

  it("puts the API's own checks next to their fields", async () => {
    authApi.mockRejectedValue(new ApiError(400, "title: Too small: 3 at least, imageUrls.0: Invalid URL"));
    expect(await saveListing(null, undefined, form(stay))).toMatchObject({
      fieldErrors: { title: "Too small: 3 at least", imageUrls: "Invalid URL" },
      values: { title: "Riad Dar Zitoun" },
    });
  });

  it("explains an unconfirmed email, someone else's listing and a failure", async () => {
    authApi.mockRejectedValueOnce(new ApiError(403, "Confirm your email first"));
    expect((await saveListing(null, undefined, form(stay)))?.error).toBe(en.apiErrors.emailUnconfirmed);
    authApi.mockRejectedValueOnce(new ApiError(404, "Listing 7 not found"));
    expect((await saveListing(7, undefined, form(stay)))?.error).toBe(errors.notYours);
    authApi.mockRejectedValueOnce(new Error("network"));
    expect((await saveListing(7, undefined, form(stay)))?.error).toBe(errors.saveFailed);
  });
});

describe("setListingActive and deleteListing", () => {
  it("call the API and refresh the host's pages", async () => {
    expect(await setListingActive(7, false)).toEqual({ ok: true });
    expect(sent()).toEqual({ isActive: false });
    expect(await deleteListing(7)).toEqual({ ok: true });
    expect(authApi).toHaveBeenLastCalledWith("/listings/7", { method: "DELETE" });
    expect(revalidatePath).toHaveBeenCalledWith("/provider", "layout");
  });

  it("say why it didn't work", async () => {
    authApi.mockRejectedValueOnce(new Error("network"));
    expect(await setListingActive(7, true)).toEqual({ ok: false, error: en.host.errors.updateFailed });
    authApi.mockRejectedValueOnce(new ApiError(409, "Listing has bookings"));
    expect(await deleteListing(7)).toEqual({ ok: false, error: en.host.errors.hasBookings });
    authApi.mockRejectedValueOnce(new Error("network"));
    expect(await deleteListing(7)).toEqual({ ok: false, error: en.host.errors.deleteFailed });
  });
});
