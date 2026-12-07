import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { Conversation } from "@/components/messages/conversation";
import { RowsSkeleton } from "@/components/shared/skeletons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { getMessages } from "@/i18n/server";
import { ApiError } from "@/lib/api";
import { formatDays } from "@/lib/dates";
import { getCurrentUser, pageApi } from "@/lib/session";
import type { Thread } from "@/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).inbox.title };
}

async function ThreadView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const [m, me] = await Promise.all([getMessages(), getCurrentUser()]);
  let thread: Thread;
  try {
    thread = await pageApi<Thread>(`/bookings/${id}/messages`, `/messages/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  if (!me) notFound();
  const t = m.inbox;
  const { booking } = thread;
  const other = thread.side === "traveler" ? booking.host : booking.traveler;
  const name = `${other.firstName} ${other.lastName}`;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/messages" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
        <ArrowLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" /> {t.back}
      </Link>
      <header className="flex items-center gap-4">
        <UserAvatar user={other} className="size-14 shrink-0 bg-mint text-forest" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="truncate text-2xl font-extrabold tracking-[-0.02em]">{thread.side === "traveler" ? t.withHost(name) : t.withGuest(name)}</h1>
          <p className="truncate text-sm text-muted-foreground">
            <Link href={`/listings/${booking.listing.id}`} className="font-semibold text-ink hover:underline">
              {booking.listing.title}
            </Link>{" "}
            · {formatDays(booking.startDate, booking.endDate, m.locale)}
          </p>
        </div>
      </header>
      <Conversation thread={thread} meId={me.id} otherName={other.firstName} />
    </div>
  );
}

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const m = await getMessages();
  return (
    <Suspense fallback={<RowsSkeleton rows={5} label={m.inbox.title} />}>
      <ThreadView params={params} />
    </Suspense>
  );
}
