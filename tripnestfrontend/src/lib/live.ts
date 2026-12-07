"use client";

import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { getLivePass } from "@/lib/actions/messages";
import { API_URL } from "@/lib/api";
import type { ChatMessage } from "@/types";

/** What the API pushes (LiveGateway), plus two events of our own: the connection's state and "fetch again". */
export type LiveEvents = {
  message: { bookingId: number; message: ChatMessage };
  read: { bookingId: number; readAt: string };
  typing: { bookingId: number; userId: number };
  unread: { count: number };
  /** Connected or not: the conversation page says when live updates are paused. */
  status: "online" | "offline";
  /** Back after a cut: anything sent meanwhile must be read from the API. */
  resync: null;
};
type Event = keyof LiveEvents;

const FROM_API: Event[] = ["message", "read", "typing", "unread"];
const RETRY_MS = 15_000;

let socket: Socket | null = null;
let users = 0;
let wasConnected = false;
let retry: ReturnType<typeof setTimeout> | undefined;
let closing: ReturnType<typeof setTimeout> | undefined;
const handlers = new Map<Event, Set<(data: never) => void>>();

function emit<E extends Event>(event: E, data: LiveEvents[E]) {
  for (const handler of handlers.get(event) ?? []) (handler as (d: LiveEvents[E]) => void)(data);
}

/** Refused (no pass, expired sign-in) or closed by the API: socket.io won't retry by itself, so we do. */
function retryLater() {
  clearTimeout(retry);
  retry = setTimeout(() => {
    if (socket && users > 0 && !socket.connected) socket.connect();
  }, RETRY_MS);
}

/**
 * One live connection per tab, opened while something listens (the header's envelope, a conversation).
 * Each (re)connection asks the website's server for a fresh one-use pass.
 */
function open() {
  clearTimeout(closing);
  if (socket) return;
  socket = io(`${API_URL}/live`, {
    transports: ["websocket"],
    auth: (cb) => {
      getLivePass().then(
        (pass) => cb({ pass }),
        () => cb({}),
      );
    },
  });
  for (const event of FROM_API) socket.on(event, (data: unknown) => emit(event, data as LiveEvents[typeof event]));
  socket.on("connect", () => {
    emit("status", "online");
    if (wasConnected) emit("resync", null);
    wasConnected = true;
  });
  socket.on("disconnect", (reason) => {
    emit("status", "offline");
    if (reason === "io server disconnect") retryLater(); // e.g. the sign-in expired
  });
  socket.on("connect_error", () => {
    emit("status", "offline");
    if (!socket?.active) retryLater();
  });
}

function close() {
  clearTimeout(retry);
  socket?.disconnect();
  socket = null;
  wasConnected = false;
}

/** Listens to a live event while the component is on screen. */
export function useLive<E extends Event>(event: E, handler: (data: LiveEvents[E]) => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const listener = (data: LiveEvents[E]) => latest.current(data);
    const set = handlers.get(event) ?? new Set();
    set.add(listener as (data: never) => void);
    handlers.set(event, set);
    users += 1;
    open();
    return () => {
      set.delete(listener as (data: never) => void);
      users -= 1;
      // Not at once: a remount (React's development double run, a language switch) would cut the
      // connection mid-handshake ("closed before the connection is established") only to open a new one.
      if (users === 0) closing = setTimeout(() => users === 0 && close(), 1_000);
    };
  }, [event]);
}

/** "…is typing", sent at most every few seconds by the caller. */
export function sendTyping(bookingId: number) {
  if (socket?.connected) socket.emit("typing", { bookingId });
}
