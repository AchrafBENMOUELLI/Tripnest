import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** Booking, paying and cancelling, with the API's refusals in the traveler's words. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { cancelBooking, createBooking, getRefundPreview, payBooking } = await import("./bookings");
/** The JSON the action sent to the API. */
const sent = () => JSON.parse((authApi.mock.calls[0][1] as RequestInit).body as string);

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

const errors = en.bookings.errors;
const input = { listingId: 2, startDate: "2027-06-10", endDate: "2027-06-13", guests: 2 };
const booking = { id: 52 };

describe("createBooking", () => {
  it("books, and refreshes the trip page only when it goes in a trip", async () => {
    authApi.mockResolvedValue(booking);
    expect(await createBooking(input)).toEqual({ ok: true, booking });
    expect(sent()).toEqual(input);
    expect(revalidatePath).not.toHaveBeenCalledWith("/trips/[id]", "page");
    await createBooking({ ...input, tripId: 9 });
    expect(revalidatePath).toHaveBeenCalledWith("/trips/[id]", "page");
  });

  it("asks a signed-out visitor to sign in, without calling the API", async () => {
    getToken.mockResolvedValue(null);
    expect(await createBooking(input)).toEqual({ ok: false, needsLogin: true, error: errors.signIn });
    expect(authApi).not.toHaveBeenCalled();
  });

  it.each([
    [401, "Unauthorized", { needsLogin: true, error: errors.signIn }],
    [403, "Confirm your email first", { error: en.apiErrors.emailUnconfirmed }],
    [403, "Forbidden", { error: errors.notAllowed }],
    [409, "These dates are not available", { error: en.apiErrors.notAvailable }],
    [400, "A message not translated yet", { error: "A message not translated yet" }],
    [500, "SQL details", { error: errors.saveFailed }],
  ])("explains a %i (%s)", async (status, message, result) => {
    authApi.mockRejectedValue(new ApiError(status, message));
    expect(await createBooking(input)).toEqual({ ok: false, ...result });
  });
});

describe("payBooking and cancelBooking", () => {
  it("give back the booking", async () => {
    authApi.mockResolvedValue(booking);
    expect(await payBooking(52)).toEqual({ ok: true, booking });
    expect(authApi).toHaveBeenLastCalledWith("/bookings/52/pay", { method: "POST" });
    expect(await cancelBooking(52)).toEqual({ ok: true, booking });
    expect(authApi).toHaveBeenLastCalledWith("/bookings/52/cancel", { method: "POST" });
  });

  it("have their own message when the API can't be reached", async () => {
    authApi.mockRejectedValue(new Error("network"));
    expect(await payBooking(52)).toEqual({ ok: false, error: errors.payFailed });
    expect(await cancelBooking(52)).toEqual({ ok: false, error: errors.cancelFailed });
  });
});

it("getRefundPreview gives null when it can't be read", async () => {
  authApi.mockResolvedValueOnce({ refund: 100 });
  expect(await getRefundPreview(52)).toEqual({ refund: 100 });
  authApi.mockRejectedValueOnce(new Error("network"));
  expect(await getRefundPreview(52)).toBeNull();
});
