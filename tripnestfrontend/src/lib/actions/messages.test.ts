import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { en } from "@/i18n/messages/en";

/** The chat's calls to the API: a failure never breaks the page. */
const authApi = vi.fn();
const getToken = vi.fn();
const revalidatePath = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));
vi.mock("@/i18n/revalidate", () => ({ revalidatePath }));
vi.mock("@/i18n/action-messages", async () => {
  const { en } = await import("@/i18n/messages/en");
  return { actionMessages: async () => ({ ...en, lang: "en", locale: "en" }) };
});

const { getLivePass, getUnreadMessages, loadThread, markConversationRead, sendMessage } = await import("./messages");

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

it("getLivePass gives a pass only to someone signed in", async () => {
  authApi.mockResolvedValueOnce({ pass: "once" });
  expect(await getLivePass()).toBe("once");
  authApi.mockRejectedValueOnce(new Error("network"));
  expect(await getLivePass()).toBeNull();
  authApi.mockClear();
  getToken.mockResolvedValue(null);
  expect(await getLivePass()).toBeNull();
  expect(authApi).not.toHaveBeenCalled();
});

describe("sendMessage", () => {
  it("gives back the saved message", async () => {
    authApi.mockResolvedValue({ id: 1, text: "Hi" });
    expect(await sendMessage(5, "Hi")).toEqual({ ok: true, message: { id: 1, text: "Hi" } });
    expect(authApi).toHaveBeenCalledWith("/bookings/5/messages", { method: "POST", body: JSON.stringify({ text: "Hi" }) });
  });

  it("explains a closed conversation and a failure", async () => {
    authApi.mockRejectedValueOnce(new ApiError(403, "This conversation is closed"));
    expect(await sendMessage(5, "Hi")).toEqual({ ok: false, error: en.apiErrors.conversationClosed });
    authApi.mockRejectedValueOnce(new Error("network"));
    expect(await sendMessage(5, "Hi")).toEqual({ ok: false, error: en.inbox.sendFailed });
  });
});

it("loadThread asks for older messages with before", async () => {
  authApi.mockResolvedValue({ messages: [] });
  expect(await loadThread(5)).toEqual({ messages: [] });
  expect(authApi).toHaveBeenLastCalledWith("/bookings/5/messages");
  await loadThread(5, 40);
  expect(authApi).toHaveBeenLastCalledWith("/bookings/5/messages?before=40");
});

it("reading never throws when the API can't be reached", async () => {
  authApi.mockResolvedValueOnce({ count: 3 });
  expect(await getUnreadMessages()).toBe(3);
  authApi.mockRejectedValue(new Error("network"));
  expect(await getUnreadMessages()).toBeNull();
  expect(await loadThread(5)).toBeNull();
  await expect(markConversationRead(5)).resolves.toBeUndefined();
  expect(authApi).toHaveBeenLastCalledWith("/bookings/5/messages/read", { method: "POST" });
});
