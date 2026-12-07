"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BellIcon, CalendarCheckIcon, CheckCheckIcon, ShieldAlertIcon, ShieldCheckIcon, ShieldOffIcon, StarIcon, UsersIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/shared/toaster";
import { useMessages } from "@/i18n/client";
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/actions/notifications";
import { timeAgo } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { AppNotification, NotificationType } from "@/types";

/** How often the badge asks for news while the tab is visible. */
const POLL_MS = 30_000;

const ICONS: Record<NotificationType, typeof BellIcon> = {
  BOOKING_REQUESTED: CalendarCheckIcon,
  BOOKING_PAID: CalendarCheckIcon,
  BOOKING_CANCELLED: CalendarCheckIcon,
  BOOKING_EXPIRED: CalendarCheckIcon,
  TRIP_ADDED: UsersIcon,
  TRIP_LEFT: UsersIcon,
  REVIEW_RECEIVED: StarIcon,
  REVIEW_REPLIED: StarIcon,
  REVIEW_HELD: ShieldAlertIcon,
  TWO_FACTOR_ON: ShieldCheckIcon,
  TWO_FACTOR_OFF: ShieldOffIcon,
};

/**
 * The bell next to the account menu: what other people did that concerns you
 * (a booking on your listing, a friend adding you to a trip, an answer to your review...).
 * The count is checked every 30 seconds; something new also shows a toast.
 */
export function NotificationBell() {
  const m = useMessages();
  const t = m.notifications;
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const known = useRef<number | null>(null); // last count seen, to spot new ones

  const textOf = useCallback((n: AppNotification) => t.text[n.type](n.data), [t]);

  const load = useCallback(async () => {
    const list = await getNotifications();
    setFailed(list === null);
    if (!list) return null;
    setItems(list.items);
    setUnread(list.unread);
    known.current = list.unread;
    return list;
  }, []);

  useEffect(() => {
    let stopped = false;
    async function check() {
      if (document.visibilityState !== "visible") return;
      const count = await getUnreadCount();
      if (stopped || count === null) return;
      const before = known.current;
      known.current = count;
      setUnread(count);
      // Something arrived since the last check: show the newest as a toast.
      if (before !== null && count > before) {
        const list = await load();
        const newest = list?.items.find((n) => !n.readAt);
        if (newest && !stopped) toast.info(textOf(newest), { id: `notification-${newest.id}` });
      }
    }
    void check();
    const timer = setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [load, textOf]);

  function open(n: AppNotification) {
    if (n.readAt) return;
    const now = new Date().toISOString();
    setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, readAt: now } : x)) ?? null);
    setUnread((c) => Math.max(c - 1, 0));
    known.current = Math.max((known.current ?? 1) - 1, 0);
    void markNotificationRead(n.id);
  }

  async function readAll() {
    const now = new Date().toISOString();
    setItems((list) => list?.map((x) => ({ ...x, readAt: x.readAt ?? now })) ?? null);
    setUnread(0);
    known.current = 0;
    if (!(await markAllNotificationsRead())) toast.error(t.failed);
  }

  return (
    <DropdownMenu
      onOpenChange={(isOpen) => {
        if (isOpen) void load();
      }}
    >
      <DropdownMenuTrigger
        aria-label={t.bell(unread)}
        className="relative flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted data-popup-open:bg-muted"
      >
        <BellIcon className="size-5" aria-hidden="true" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute end-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[0.6875rem] font-bold leading-none text-danger-bg ring-2 ring-card"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-[min(380px,calc(100vw-2rem))] rounded-2xl p-0">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <p className="font-bold text-ink">{t.title}</p>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => void readAll()}
              className="flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-semibold text-forest hover:bg-mint focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <CheckCheckIcon className="size-4" aria-hidden="true" />
              {t.markAllRead}
            </button>
          )}
        </div>
        <div className="max-h-[min(440px,70vh)] overflow-y-auto p-2">
          {items === null ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">{failed ? t.failed : t.loading}</p>
          ) : items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t.empty}</p>
          ) : (
            items.map((n) => {
              const Icon = ICONS[n.type] ?? BellIcon;
              return (
                <DropdownMenuItem
                  key={n.id}
                  render={<Link href={n.link} />}
                  onClick={() => open(n)}
                  className={cn("items-start gap-3 rounded-xl px-3 py-2.5", !n.readAt && "bg-mint/50")}
                >
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-forest ring-1 ring-border">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className={cn("text-sm leading-snug text-ink", !n.readAt && "font-semibold")}>{textOf(n)}</span>
                    <span className="text-xs text-muted-foreground">{timeAgo(n.createdAt, m.locale)}</span>
                  </span>
                  {!n.readAt && (
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-forest">
                      <span className="sr-only">{t.unread}</span>
                    </span>
                  )}
                </DropdownMenuItem>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
