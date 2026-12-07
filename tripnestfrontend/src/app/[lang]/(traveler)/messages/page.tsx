import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MailIcon } from "lucide-react";
import { InboxRefresher } from "@/components/messages/inbox-refresher";
import { RowsSkeleton } from "@/components/shared/skeletons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { getMessages } from "@/i18n/server";
import { formatDays, timeAgo } from "@/lib/dates";
import { getCurrentUser, pageApi } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { Conversation } from "@/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).inbox.title };
}

async function Inbox() {
  const [conversations, me, m] = await Promise.all([pageApi<Conversation[]>("/messages", "/messages"), getCurrentUser(), getMessages()]);
  const t = m.inbox;

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
          <MailIcon className="size-6" aria-hidden="true" />
        </span>
        <p className="max-w-sm text-muted-foreground">{t.empty}</p>
        <InboxRefresher />
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      <InboxRefresher />
      {conversations.map((c) => {
        const mine = c.lastMessage.senderId === me?.id;
        return (
          <li key={c.bookingId}>
            <Link
              href={`/messages/${c.bookingId}`}
              className={cn(
                "flex items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted",
                c.unread > 0 && "border-forest/40",
              )}
            >
              <UserAvatar user={c.other} className="size-12 shrink-0 bg-mint text-forest" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="flex items-baseline justify-between gap-3">
                  <span className={cn("truncate", c.unread > 0 ? "font-extrabold" : "font-bold")}>
                    {c.other.firstName} {c.other.lastName}
                  </span>
                  <time dateTime={c.lastMessage.createdAt} className="shrink-0 text-xs text-muted-foreground">
                    {timeAgo(c.lastMessage.createdAt, m.locale)}
                  </time>
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {c.listing.title} · {formatDays(c.startDate, c.endDate, m.locale)}
                </p>
                <p className={cn("truncate text-sm", c.unread > 0 ? "font-semibold text-ink" : "text-muted-foreground")}>
                  {mine && `${t.you}: `}
                  {/* Written by people, in any language: its own direction inside an Arabic page and the other way round. */}
                  <bdi>{c.lastMessage.body}</bdi>
                </p>
              </div>
              {c.unread > 0 && (
                <span className="shrink-0 rounded-full bg-forest px-2.5 py-1 text-xs font-bold text-background">{t.unread(c.unread)}</span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function MessagesPage() {
  const t = (await getMessages()).inbox;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{t.title}</h1>
        <p className="text-muted-foreground">{t.intro}</p>
      </div>
      <Suspense fallback={<RowsSkeleton rows={4} label={t.title} />}>
        <Inbox />
      </Suspense>
    </div>
  );
}
