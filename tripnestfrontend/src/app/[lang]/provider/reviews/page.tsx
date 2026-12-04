import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { StarIcon } from "lucide-react";
import { ReplyForm } from "@/components/provider/reply-form";
import { RowsSkeleton } from "@/components/shared/skeletons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { PageHeader } from "@/components/workspace/page-header";
import { getMessages } from "@/i18n/server";
import { formatDays } from "@/lib/dates";
import { pageApi } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { ReviewWithListing } from "@/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).hostReviews.title };
}

async function ReceivedReviews() {
  const [reviews, m] = await Promise.all([pageApi<ReviewWithListing[]>("/reviews/received", "/provider/reviews"), getMessages()]);
  const t = m.hostReviews;
  if (reviews.length === 0) {
    return <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">{t.none}</p>;
  }
  const waiting = reviews.filter((r) => !r.reply).length;
  return (
    <div className="flex flex-col gap-4">
      <p className="font-semibold text-muted-foreground">{waiting > 0 ? t.waiting(waiting) : t.allAnswered}</p>
      <ul className="flex flex-col gap-4">
        {reviews.map((r) => (
          <li key={r.id} className={cn("flex flex-col gap-4 rounded-3xl border bg-white p-5 sm:p-6", r.reply ? "border-border" : "border-forest/40")}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <UserAvatar user={r.user} className="size-11 bg-sand text-ink" />
                <div>
                  <p className="font-bold">
                    {r.user.firstName} {r.user.lastName[0]}.
                  </p>
                  <p className="text-sm text-muted-foreground">{formatDays(r.createdAt, null, m.locale)}</p>
                </div>
              </div>
              <Link href={`/listings/${r.listing.id}#reviews`} className="text-sm font-bold text-forest hover:underline">
                {r.listing.title}
              </Link>
            </div>
            <span className="flex gap-0.5" role="img" aria-label={m.reviews.stars(r.rating)}>
              {Array.from({ length: 5 }, (_, i) => (
                <StarIcon key={i} className={cn("size-4", i < r.rating ? "fill-sand-deep text-sand-deep" : "text-border")} aria-hidden="true" />
              ))}
            </span>
            <p className="leading-relaxed text-ink/85">{r.comment}</p>
            {r.repliedAt && <p className="text-xs text-muted-foreground">{t.repliedOn(formatDays(r.repliedAt, null, m.locale))}</p>}
            <ReplyForm reviewId={r.id} listingId={r.listing.id} initial={r.reply} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function ProviderReviewsPage() {
  const m = await getMessages();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={m.hostReviews.title} description={m.hostReviews.description} />
      <Suspense fallback={<RowsSkeleton rows={3} label={m.common.loading} />}>
        <ReceivedReviews />
      </Suspense>
    </div>
  );
}
