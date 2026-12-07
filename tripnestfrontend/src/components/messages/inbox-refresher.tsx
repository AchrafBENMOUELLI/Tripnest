"use client";

import { useRouter } from "next/navigation";
import { useLive } from "@/lib/live";

/** Keeps the inbox current: a new message (or "read" in another tab) re-reads the list from the server. */
export function InboxRefresher() {
  const router = useRouter();
  useLive("message", () => router.refresh());
  useLive("unread", () => router.refresh());
  useLive("resync", () => router.refresh());
  return null;
}
