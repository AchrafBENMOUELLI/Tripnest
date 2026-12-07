"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HeartIcon } from "lucide-react";
import { useMessages } from "@/i18n/client";
import { setFavorite } from "@/lib/actions/favorites";
import { toast } from "@/components/shared/toaster";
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

  function save(next: boolean) {
    setSaved(next);
    startTransition(async () => {
      const result = await setFavorite(listingId, next);
      if (result.ok) {
        const id = `favorite-${listingId}`; // clicking again replaces this listing's toast
        if (next) toast.success(m.toasts.favoriteAdded, { id });
        // Removing comes with an Undo button: one click puts it back.
        else toast.success(m.toasts.favoriteRemoved, { id, action: { label: m.toasts.undo, onClick: () => save(true) } });
        return;
      }
      setSaved(!next);
      if (result.needsLogin) router.push(`/login?next=${encodeURIComponent(pathname)}`);
      else toast.error(result.error);
    });
  }

  return (
    <button
      type="button"
      onClick={() => save(!saved)}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? m.listing.removeFromFavorites(title) : m.listing.saveToFavorites(title)}
      className={cn(
        "flex items-center justify-center gap-2 transition-colors disabled:opacity-70",
        variant === "overlay"
          ? "size-11 rounded-full bg-card/90 text-ink shadow-sm backdrop-blur hover:bg-card"
          : "h-11 rounded-xl px-3 text-[0.9375rem] font-semibold hover:bg-muted",
        className,
      )}
    >
      <HeartIcon className={cn("size-5", saved && "fill-danger text-danger")} aria-hidden="true" />
      {variant === "inline" && (saved ? m.listing.saved : m.listing.save)}
    </button>
  );
}
