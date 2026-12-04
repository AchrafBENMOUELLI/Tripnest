import { MessageSquareReplyIcon, StarIcon } from "lucide-react";
import { GuestsSay } from "@/components/listings/guests-say";
import { UserAvatar } from "@/components/shared/user-avatar";
import { getMessages } from "@/i18n/server";
import { formatMonth } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Review } from "@/types";

function Stars({ rating, label }: { rating: number; label: string }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={label}>
      {Array.from({ length: 5 }, (_, i) => (
        <StarIcon key={i} className={cn("size-4", i < rating ? "fill-sand-deep text-sand-deep" : "text-border")} aria-hidden="true" />
      ))}
    </span>
  );
}

export async function ReviewsList({
  reviews,
  averageRating,
  reviewCount,
  summary,
  hostName,
}: {
  reviews: Review[];
  averageRating: number | null;
  reviewCount: number;
  /** "What guests say", when the local AI has written one. */
  summary?: { text: string; highlights: string[]; count: number } | null;
  /** Shown above the host's replies. */
  hostName: string;
}) {
  const m = await getMessages();
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="flex scroll-mt-24 flex-col gap-6">
      <h2 id="reviews-title" className="flex items-center gap-2 text-2xl font-extrabold tracking-[-0.02em]">
        {averageRating !== null ? (
          <>
            <StarIcon className="size-6 fill-ink" aria-hidden="true" />
            {averageRating.toFixed(1)} · {m.listing.reviewCount(reviewCount)}
          </>
        ) : (
          m.reviews.title
        )}
      </h2>

      {summary && <GuestsSay summary={summary.text} highlights={summary.highlights} count={summary.count} />}

      {reviews.length === 0 ? (
        <p className="rounded-2xl bg-muted/60 p-5 text-muted-foreground">{m.reviews.none}</p>
      ) : (
        <ul className="grid gap-8 md:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id} className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <UserAvatar user={r.user} className="size-11 bg-sand text-ink" />
                <div>
                  <p className="font-bold">
                    {r.user.firstName} {r.user.lastName[0]}.
                  </p>
                  <p className="text-sm text-muted-foreground">{formatMonth(r.createdAt, m.locale)}</p>
                </div>
              </div>
              <Stars rating={r.rating} label={m.reviews.stars(r.rating)} />
              <p className="leading-relaxed text-ink/85">{r.comment}</p>
              {r.reply && (
                <div className="flex flex-col gap-1.5 rounded-2xl border-s-4 border-forest/40 bg-muted/60 px-4 py-3">
                  <p className="flex items-center gap-2 text-sm font-bold text-forest">
                    <MessageSquareReplyIcon className="size-4" aria-hidden="true" />
                    {m.reviews.hostReply(hostName)}
                  </p>
                  <p className="leading-relaxed text-ink/85">{r.reply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
