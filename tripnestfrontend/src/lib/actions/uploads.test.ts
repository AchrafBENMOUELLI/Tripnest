import { beforeEach, expect, it, vi } from "vitest";
import { en } from "@/i18n/messages/en";

/** One photo to the API: quick checks here, then its answer in the host's words. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { uploadPhoto } = await import("./uploads");

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
const photo = (size = 10, type = "image/png") => {
  const data = new FormData();
  data.set("file", new File([new Uint8Array(size)], "a.png", { type }));
  return data;
};

it("sends the photo with the session and gives back its link", async () => {
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ url: "https://x.test/a.png" }), { status: 201 }));
  expect(await uploadPhoto(photo())).toEqual({ ok: true, url: "https://x.test/a.png" });
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  expect(url).toMatch(/\/uploads\/photos$/);
  expect(init.headers).toEqual({ Authorization: "Bearer token" }); // no content type: fetch sets the multipart one
  expect((init.body as FormData).get("file")).toBeInstanceOf(File);
});

it("refuses no file, an empty one, another type and more than 5 MB before sending", async () => {
  expect(await uploadPhoto(new FormData())).toEqual({ ok: false, error: en.upload.wrongType });
  expect(await uploadPhoto(photo(0))).toEqual({ ok: false, error: en.upload.wrongType });
  expect(await uploadPhoto(photo(10, "application/pdf"))).toEqual({ ok: false, error: en.upload.wrongType });
  expect(await uploadPhoto(photo(5 * 1024 * 1024 + 1))).toEqual({ ok: false, error: en.upload.tooBig });
  expect(fetchMock).not.toHaveBeenCalled();
});

it("fails when signed out or when the API can't be reached", async () => {
  fetchMock.mockRejectedValue(new Error("network"));
  expect(await uploadPhoto(photo())).toEqual({ ok: false, error: en.upload.failed });
  getToken.mockResolvedValue(null);
  expect(await uploadPhoto(photo())).toEqual({ ok: false, error: en.upload.failed });
});

it.each([
  [413, en.upload.tooBig],
  [400, en.upload.wrongType],
  [500, en.upload.failed],
])("explains a %i", async (status, error) => {
  fetchMock.mockResolvedValue(new Response("{}", { status }));
  expect(await uploadPhoto(photo())).toEqual({ ok: false, error });
});
