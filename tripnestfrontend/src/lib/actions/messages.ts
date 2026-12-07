"use server";

import { actionMessages } from "@/i18n/action-messages";
import { ApiError } from "@/lib/api";
import { translateApiError } from "@/lib/api-errors";
import { authApi, getToken } from "@/lib/session";
import type { ChatMessage, Thread } from "@/types";

export type SendResult = { ok: true; message: ChatMessage } | { ok: false; error: string };

/**
 * A one-use pass for the live connection. The sign-in token stays in its httpOnly cookie:
 * the browser only ever holds this pass, which works once, for a minute. Null when signed out.
 */
export async function getLivePass(): Promise<string | null> {
  if (!(await getToken())) return null;
  try {
    return (await authApi<{ pass: string }>("/messages/live-pass", { method: "POST" })).pass;
  } catch {
    return null;
  }
}

export async function sendMessage(bookingId: number, text: string): Promise<SendResult> {
  const m = await actionMessages();
  try {
    const message = await authApi<ChatMessage>(`/bookings/${bookingId}/messages`, { method: "POST", body: JSON.stringify({ text }) });
    return { ok: true, message };
  } catch (e) {
    const known = e instanceof ApiError ? translateApiError(e.message, m.apiErrors) : null;
    return { ok: false, error: known ?? m.inbox.sendFailed };
  }
}

/** The reader has the conversation open: the other person's messages become read ("Seen" for them). */
export async function markConversationRead(bookingId: number): Promise<void> {
  try {
    await authApi(`/bookings/${bookingId}/messages/read`, { method: "POST" });
  } catch {
    // Next time the page opens it is marked again.
  }
}

/** The conversation again (after a reconnection, nothing missed), or older messages with `before`. */
export async function loadThread(bookingId: number, before?: number): Promise<Thread | null> {
  try {
    return await authApi<Thread>(`/bookings/${bookingId}/messages${before ? `?before=${before}` : ""}`);
  } catch {
    return null;
  }
}

export async function getUnreadMessages(): Promise<number | null> {
  try {
    return (await authApi<{ count: number }>("/messages/unread-count")).count;
  } catch {
    return null;
  }
}
