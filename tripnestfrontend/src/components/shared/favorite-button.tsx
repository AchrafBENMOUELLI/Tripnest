"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HeartIcon } from "lucide-react";
import { useMessages } from "@/i18n/client";
import { setFavorite } from "@/lib/actions/favorites";
import { cn } from "@/lib/utils";

/** Heart toggle. Updates at once, then rolls back if the API refuses. Signed-out: goes to sign-in. */
export function FavoriteButton({
  listingId,
  title,
  initialSaved,
  variant = "overlay",
  className,
}: {
  listingId: number;
  title: string;
  initialSaved: boolean;
  variant?: "overlay" | "inline";
  className?: string;
}) {
  const router = useRouter();
  const m = useMessages();
  const pathname = usePathname();
  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      const result = await setFavorite(listingId, next);
      if (result.ok) return;
      setSaved(!next);
      if (result.needsLogin) router.push(`/login?next=${encodeURIComponent(pathname)}`);
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? m.listing.removeFromFavorites(title) : m.listing.saveToFavorites(title)}
      className={cn(
        "flex items-center justify-center gap-2 transition-colors disabled:opacity-70",
        variant === "overlay"
          ? "size-11 rounded-full bg-white/90 text-ink shadow-sm backdrop-blur hover:bg-white"
          : "h-11 rounded-xl px-3 text-[15px] font-semibold hover:bg-muted",
        className,
      )}
    >
      <HeartIcon className={cn("size-5", saved && "fill-danger text-danger")} aria-hidden="true" />
      {variant === "inline" && (saved ? m.listing.saved : m.listing.save)}
    </button>
  );
}
