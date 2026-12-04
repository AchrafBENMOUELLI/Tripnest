"use client";

import { useMessages } from "@/i18n/client";

/** Announces "Loading…" (in the page's language) once to screen readers; the shapes inside are hidden. */
export function LoadingStatus({ label, className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  const m = useMessages();
  return (
    <div role="status" aria-label={label ?? m.common.loading} className={className}>
      {children}
    </div>
  );
}
