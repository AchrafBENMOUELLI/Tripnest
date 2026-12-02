import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { StarIcon } from "lucide-react";
import { DeleteReviewButton } from "@/components/admin/delete-review-button";
import { PageHeader } from "@/components/workspace/page-header";
import { api } from "@/lib/api";
import type { ReviewWithListing } from "@/types";
import { RowsSkeleton } from "@/components/shared/skeletons";
import { Pagination } from "@/components/shared/pagination";
import { paginate } from "@/lib/paginate";

export const metadata: Metadata = { title: "Reviews" };
const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" });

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
      <Pagination {...pages} noun="reviews" hrefFor={(n) => (n > 1 ? `/admin/reviews?page=${n}` : "/admin/reviews")} />
    </div>
  );
}

export default function AdminReviewsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Reviews" description="Remove reviews that break the rules. Ratings update right away." />
      <Suspense fallback={<RowsSkeleton rows={4} thumb="none" label="Loading reviews" />}>
        <AllReviews searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
