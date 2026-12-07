"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { SendHorizontalIcon, WifiOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { loadThread, markConversationRead, sendMessage } from "@/lib/actions/messages";
import { byDay, lastSeenId, markMineRead, mergeMessages } from "@/lib/chat";
import { sendTyping, useLive } from "@/lib/live";
import { cn } from "@/lib/utils";
import type { ChatMessage, Thread } from "@/types";

const MAX_LENGTH = 2000; // the API's limit (MAX_MESSAGE_LENGTH)
const TYPING_EVERY_MS = 3000; // "…is typing" goes out at most this often
const TYPING_SHOWN_MS = 4000; // and is shown this long after the last one
const noSubscribe = () => () => {};

/**
 * One booking's conversation: the history from the server, then live (new messages, "Seen",
 * "…is typing"). Sending goes through a Server Action (POST /bookings/:id/messages); the message
 * also comes back on the live connection, and mergeMessages() keeps it once.
 */
export function Conversation({ thread, meId, otherName }: { thread: Thread; meId: number; otherName: string }) {
  const m = useMessages();
  const t = m.inbox;
  const bookingId = thread.booking.id;
  const [messages, setMessages] = useState<ChatMessage[]>(thread.messages);
  const [hasMore, setHasMore] = useState(thread.hasMore);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [offline, setOffline] = useState(false);
  const [sending, startSending] = useTransition();
  const [loadingOlder, startLoadingOlder] = useTransition();
  const list = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastTypingSent = useRef(0);
  const wasOnline = useRef(false);
  const boxId = useId();
  // Times and day lines follow the reader's time zone, which only the browser knows: the history is drawn there.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);

  const readIfVisible = useCallback(() => {
    if (document.visibilityState === "visible") void markConversationRead(bookingId);
  }, [bookingId]);

  // Opening the conversation reads it; so does coming back to the tab.
  useEffect(() => {
    readIfVisible();
    document.addEventListener("visibilitychange", readIfVisible);
    return () => document.removeEventListener("visibilitychange", readIfVisible);
  }, [readIfVisible]);

  // Stay at the bottom when something arrives, unless the reader scrolled up to read older messages.
  useLayoutEffect(() => {
    if (atBottom.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, typing]);

  useLive("message", ({ bookingId: id, message }) => {
    if (id !== bookingId) return;
    setMessages((prev) => mergeMessages(prev, [message]));
    if (message.senderId !== meId) {
      setTyping(false);
      readIfVisible();
    }
  });
  useLive("read", ({ bookingId: id, readAt }) => {
    if (id === bookingId) setMessages((prev) => markMineRead(prev, meId, readAt));
  });
  useLive("typing", ({ bookingId: id, userId }) => {
    if (id !== bookingId || userId === meId) return;
    setTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), TYPING_SHOWN_MS);
  });
  useLive("status", (status) => {
    if (status === "online") wasOnline.current = true;
    setOffline(status === "offline" && wasOnline.current);
  });
  // Back after a cut: read what was sent meanwhile.
  useLive("resync", () => {
    void loadThread(bookingId).then((fresh) => {
      if (fresh) setMessages((prev) => mergeMessages(prev, fresh.messages));
      readIfVisible();
    });
  });
  useEffect(() => () => clearTimeout(typingTimer.current), []);

  function onInput(value: string) {
    setText(value);
    setError(null);
    const now = Date.now();
    if (value.trim() && now - lastTypingSent.current > TYPING_EVERY_MS) {
      lastTypingSent.current = now;
      sendTyping(bookingId);
    }
  }

  function send() {
    const body = text.trim();
    if (!body || sending) return;
    if (body.length > MAX_LENGTH) return setError(t.tooLong(MAX_LENGTH));
    startSending(async () => {
      const result = await sendMessage(bookingId, body);
      if (!result.ok) return setError(result.error);
      atBottom.current = true;
      setMessages((prev) => mergeMessages(prev, [result.message]));
      setText("");
      lastTypingSent.current = 0;
    });
  }

  function older() {
    const first = messages[0];
    if (!first) return;
    startLoadingOlder(async () => {
      const page = await loadThread(bookingId, first.id);
      if (!page) return;
      atBottom.current = false;
      setMessages((prev) => mergeMessages(prev, page.messages));
      setHasMore(page.hasMore);
    });
  }

  const seen = lastSeenId(messages, meId);
  const time = new Intl.DateTimeFormat(m.locale, { hour: "2-digit", minute: "2-digit" });
  const dayName = new Intl.DateTimeFormat(m.locale, { weekday: "long", day: "numeric", month: "long" });
  const closesOn = new Intl.DateTimeFormat(m.locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(thread.closesAt));

  return (
    <div className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card">
      {offline && (
        <p role="status" className="flex items-center gap-2 border-b border-border bg-warning-bg px-4 py-2 text-sm">
          <WifiOffIcon className="size-4 text-warning" aria-hidden="true" /> {t.reconnecting}
        </p>
      )}
      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex h-[min(60dvh,560px)] flex-col gap-1 overflow-y-auto px-4 py-5 sm:px-6"
      >
        {hasMore && (
          <Button variant="outline" size="sm" className="mb-3 self-center" disabled={loadingOlder} onClick={older}>
            {t.older}
          </Button>
        )}
        {messages.length === 0 && <p className="m-auto max-w-xs text-center text-muted-foreground">{t.start}</p>}
        <div role="log" aria-live="polite" className="flex flex-col gap-1">
          {inBrowser && byDay(messages).map((group) => (
            <section key={group.day} className="flex flex-col gap-1">
              <h2 className="my-3 self-center rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                {group.when === "today" ? t.today : group.when === "yesterday" ? t.yesterday : dayName.format(new Date(group.messages[0].createdAt))}
              </h2>
              {group.messages.map((msg) => {
                const mine = msg.senderId === meId;
                return (
                  <div key={msg.id} className={cn("flex max-w-[85%] flex-col gap-0.5 sm:max-w-[70%]", mine ? "items-end self-end" : "items-start self-start")}>
                    {/* Outside the bubble: inside, it would decide the bubble's direction (dir="auto" reads the first letters). */}
                    <span className="sr-only">{mine ? t.you : otherName}: </span>
                    <p
                      dir="auto" // the writer's language decides, not the page's
                      className={cn(
                        "rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap",
                        mine ? "rounded-ee-md bg-brand text-on-brand" : "rounded-es-md bg-muted text-foreground",
                      )}
                    >
                      {msg.body}
                    </p>
                    <span className="px-1 text-xs text-muted-foreground">
                      <time dateTime={msg.createdAt}>{time.format(new Date(msg.createdAt))}</time>
                      {seen === msg.id && <> · {t.seen}</>}
                    </span>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
        {typing && (
          <p role="status" className="mt-2 self-start px-1 text-sm text-muted-foreground italic">
            {t.typing(otherName)}
          </p>
        )}
      </div>
      {thread.canWrite ? (
        <form
          className="flex flex-col gap-2 border-t border-border p-3 sm:p-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {error && (
            <p role="alert" className="text-sm font-semibold text-danger">
              {error}
            </p>
          )}
          <div className="flex items-end gap-2">
            <label htmlFor={boxId} className="sr-only">
              {t.placeholder}
            </label>
            <textarea
              id={boxId}
              value={text}
              onChange={(e) => onInput(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends, Shift+Enter starts a new line (not while an input method is composing).
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={2}
              maxLength={MAX_LENGTH}
              placeholder={t.placeholder}
              dir="auto"
              className="min-h-12 flex-1 resize-none rounded-2xl border border-input bg-background px-4 py-3 text-[0.9375rem] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
            />
            <Button type="submit" size="lg" disabled={sending || !text.trim()} aria-label={t.send}>
              <SendHorizontalIcon className="size-5 rtl:rotate-180" aria-hidden="true" />
              <span className="hidden sm:inline">{t.send}</span>
            </Button>
          </div>
          <p className="px-1 text-xs text-muted-foreground">{t.closesOn(closesOn)}</p>
        </form>
      ) : (
        <p className="border-t border-border bg-muted px-4 py-3 text-sm text-muted-foreground">{t.closed}</p>
      )}
    </div>
  );
}
