"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MailIcon } from "lucide-react";
import { toast } from "@/components/shared/toaster";
import { useMessages } from "@/i18n/client";
import { useLive } from "@/lib/live";

/**
 * The envelope next to the bell: unread messages, updated live. A message arriving while you're
 * on another page also shows a toast with a button to open it.
 */
export function MessagesLink({ unread: initial, meId }: { unread: number; meId: number }) {
  const t = useMessages().inbox;
  const [unread, setUnread] = useState(initial);
  const pathname = usePathname();
  const router = useRouter();

  useLive("unread", ({ count }) => setUnread(count));
  useLive("message", ({ bookingId, message }) => {
    const here = pathname === `/messages/${bookingId}` || pathname.endsWith(`/messages/${bookingId}`);
    if (message.senderId === meId || here) return;
    toast.info(t.newMessage, { id: `message-${bookingId}`, action: { label: t.open, onClick: () => router.push(`/messages/${bookingId}`) } });
  });

  return (
    <Link
      href="/messages"
      aria-label={t.envelope(unread)}
      className="relative flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted"
    >
      <MailIcon className="size-5" aria-hidden="true" />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute end-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[0.6875rem] font-bold leading-none text-danger-bg ring-2 ring-card"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
