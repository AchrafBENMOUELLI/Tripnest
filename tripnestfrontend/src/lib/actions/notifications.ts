"use server";

import { authApi, getToken } from "@/lib/session";
import type { AppNotification } from "@/types";

export type NotificationList = { items: AppNotification[]; unread: number };

/** The bell's list. null when signed out or the API can't be reached (the bell just shows nothing new). */
export async function getNotifications(): Promise<NotificationList | null> {
  if (!(await getToken())) return null;
  try {
    return await authApi<NotificationList>("/notifications");
  } catch {
    return null;
  }
}

/** The badge's number, asked every 30 seconds while the tab is open. */
export async function getUnreadCount(): Promise<number | null> {
  if (!(await getToken())) return null;
  try {
    return (await authApi<{ unread: number }>("/notifications/unread-count")).unread;
  } catch {
    return null;
  }
}

export async function markNotificationRead(id: number): Promise<void> {
  await authApi(`/notifications/${id}/read`, { method: "POST" }).catch(() => undefined);
}

export async function markAllNotificationsRead(): Promise<boolean> {
  try {
    await authApi("/notifications/read-all", { method: "POST" });
    return true;
  } catch {
    return false;
  }
}
