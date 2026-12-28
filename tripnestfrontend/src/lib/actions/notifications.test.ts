import { beforeEach, expect, it, vi } from "vitest";

/** The bell: signed out or without the API, it just shows nothing new. */
const authApi = vi.fn();
const getToken = vi.fn();
vi.mock("@/lib/session", () => ({ authApi, getToken }));

const { getNotifications, getUnreadCount, markAllNotificationsRead, markNotificationRead } = await import("./notifications");

beforeEach(() => {
  authApi.mockReset();
  getToken.mockReset().mockResolvedValue("token");
});

it("reads the list and the count", async () => {
  authApi.mockResolvedValueOnce({ items: [], unread: 2 }).mockResolvedValueOnce({ unread: 2 });
  expect(await getNotifications()).toEqual({ items: [], unread: 2 });
  expect(await getUnreadCount()).toBe(2);
});

it("doesn't call the API when signed out", async () => {
  getToken.mockResolvedValue(null);
  expect(await getNotifications()).toBeNull();
  expect(await getUnreadCount()).toBeNull();
  expect(authApi).not.toHaveBeenCalled();
});

it("marks one or all as read", async () => {
  authApi.mockResolvedValue(undefined);
  await markNotificationRead(3);
  expect(authApi).toHaveBeenLastCalledWith("/notifications/3/read", { method: "POST" });
  expect(await markAllNotificationsRead()).toBe(true);
});

it("never throws when the API can't be reached", async () => {
  authApi.mockRejectedValue(new Error("network"));
  expect(await getNotifications()).toBeNull();
  expect(await getUnreadCount()).toBeNull();
  await expect(markNotificationRead(3)).resolves.toBeUndefined();
  expect(await markAllNotificationsRead()).toBe(false);
});
