import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** Reviews and the host's replies. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { approveReview, createReview, deleteReply, deleteReview, saveReply } = await import("./reviews");
/** The JSON the action sent to the API. */
const sent = () => JSON.parse((authApi.mock.calls[0][1] as RequestInit).body as string);

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

const errors = en.reviewForm.errors;

describe("createReview", () => {
  it("sends the trimmed comment, and says when the review check holds it", async () => {
    authApi.mockResolvedValueOnce({ status: "PUBLISHED" });
    expect(await createReview(2, 5, "  Lovely place  ")).toEqual({ ok: true, held: false });
    expect(sent()).toEqual({ listingId: 2, rating: 5, comment: "Lovely place" });
    authApi.mockResolvedValueOnce({ status: "FLAGGED" });
    expect(await createReview(2, 1, "Call me at...")).toEqual({ ok: true, held: true });
  });

  it("asks for a rating and a few words before calling the API", async () => {
    expect(await createReview(2, 0, "Lovely")).toEqual({ ok: false, error: errors.rating });
    expect(await createReview(2, 6, "Lovely")).toEqual({ ok: false, error: errors.rating });
    expect(await createReview(2, 5, " a ")).toEqual({ ok: false, error: errors.tooShort });
    expect(authApi).not.toHaveBeenCalled();
  });

  it.each([
    [409, "x", errors.duplicate],
    [403, "You can only review listings you booked", en.apiErrors.reviewNotBooked],
    [400, "something new", errors.failed],
    [500, "SQL details", errors.failed],
  ])("explains a %i (%s)", async (status, message, error) => {
    authApi.mockRejectedValue(new ApiError(status, message));
    expect(await createReview(2, 5, "Lovely")).toEqual({ ok: false, error });
  });
});

describe("other review actions", () => {
  const cases = [
    { name: "approveReview", run: () => approveReview(3), path: "/reviews/3/approve", method: "PUT", error: "We couldn't publish this review." },
    { name: "deleteReview", run: () => deleteReview(3), path: "/reviews/3", method: "DELETE", error: errors.deleteFailed },
    { name: "saveReply", run: () => saveReply(3, 2, " Thank you! "), path: "/reviews/3/reply", method: "PUT", error: en.hostReviews.failed },
    { name: "deleteReply", run: () => deleteReply(3, 2), path: "/reviews/3/reply", method: "DELETE", error: en.hostReviews.failed },
  ];

  it.each(cases)("$name calls the API, or says it failed", async ({ run, path, method, error }) => {
    expect(await run()).toEqual({ ok: true });
    expect(authApi).toHaveBeenCalledWith(path, expect.objectContaining({ method }));
    authApi.mockRejectedValue(new Error("network"));
    expect(await run()).toEqual({ ok: false, error });
  });

  it("refuses an empty reply", async () => {
    expect(await saveReply(3, 2, " ")).toEqual({ ok: false, error: en.hostReviews.tooShort });
    expect(authApi).not.toHaveBeenCalled();
  });
});
