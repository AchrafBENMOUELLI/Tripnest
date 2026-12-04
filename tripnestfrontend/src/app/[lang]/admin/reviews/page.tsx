import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { StarIcon } from "lucide-react";
import { ApproveReviewButton } from "@/components/admin/approve-review-button";
import { DeleteReviewButton } from "@/components/admin/delete-review-button";
import { PageHeader } from "@/components/workspace/page-header";
import { api } from "@/lib/api";
import { pageApi } from "@/lib/session";
import type { ReviewWithListing } from "@/types";
import { RowsSkeleton } from "@/components/shared/skeletons";
import { Pagination } from "@/components/shared/pagination";
import { paginate } from "@/lib/paginate";

export const metadata: Metadata = { title: "Reviews" };
const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" });

/** Reviews the review check held back: a link, or the local AI found them insulting or spam. */
async function HeldReviews() {
  const held = await pageApi<ReviewWithListing[]>("/reviews/flagged", "/admin/reviews");
  return (
    <section aria-labelledby="held" className="flex flex-col gap-3">
      <h2 id="held" className="text-xl font-bold">
        Waiting for a check {held.length > 0 && <span className="text-muted-foreground">({held.length})</span>}
      </h2>
      {held.length === 0 ? (
        <p className="text-muted-foreground">Nothing to check. Held reviews show up here.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {held.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-sand-deep/50 bg-sand/30 p-4">
              <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
                <p className="text-sm font-semibold text-foreground/80">{r.flagReason ?? "Held for a check"}</p>
                <p className="flex items-center gap-2 font-bold">
                  <span className="flex items-center gap-1">
                    <StarIcon className="size-4 fill-sand-deep text-sand-deep" aria-hidden="true" />
                    {r.rating}
                    <span className="sr-only"> out of 5</span>
                  </span>
                  {r.listing.title}
                </p>
                <p className="leading-relaxed">{r.comment}</p>
                <p className="text-sm text-muted-foreground">
                  {r.user.firstName} {r.user.lastName} · {day.format(new Date(r.createdAt))}
                </p>
              </div>
              <div className="flex items-start gap-2">
                <ApproveReviewButton id={r.id} />
                <DeleteReviewButton id={r.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function AllReviews({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  const { items: reviews, ...pages } = paginate(await api<ReviewWithListing[]>("/reviews"), page, 10);
  if (pages.total === 0) return <p className="text-muted-foreground">No reviews yet.</p>;
  return (
    <div className="flex flex-col gap-8">
      <ul className="flex flex-col gap-2">
        {reviews.map((r) => (
          <li key={r.id} className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border bg-white p-4">
            <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
              <p className="flex items-center gap-2 font-bold">
                <span className="flex items-center gap-1">
                  <StarIcon className="size-4 fill-sand-deep text-sand-deep" aria-hidden="true" />
                  {r.rating}
                  <span className="sr-only"> out of 5</span>
                </span>
                <Link href={`/listings/${r.listing.id}`} className="hover:underline">
                  {r.listing.title}
                </Link>
              </p>
              <p className="leading-relaxed">{r.comment}</p>
              <p className="text-sm text-muted-foreground">
                {r.user.firstName} {r.user.lastName} · {day.format(new Date(r.createdAt))}
              </p>
            </div>
            <DeleteReviewButton id={r.id} />
          </li>
        ))}
      </ul>
      <Pagination {...pages} hrefFor={(n) => (n > 1 ? `/admin/reviews?page=${n}` : "/admin/reviews")} />
    </div>
  );
}

export default function AdminReviewsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Reviews"
        description="Remove reviews that break the rules. Reviews with a link, or that the local AI finds insulting or spam, wait for you before they go public."
      />
      <Suspense fallback={<RowsSkeleton rows={1} thumb="none" label="Loading held reviews" />}>
        <HeldReviews />
      </Suspense>
      <section aria-labelledby="published" className="flex flex-col gap-3">
        <h2 id="published" className="text-xl font-bold">
          Published
        </h2>
        <Suspense fallback={<RowsSkeleton rows={4} thumb="none" label="Loading reviews" />}>
          <AllReviews searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}
