import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheckIcon, PlusIcon, StarIcon } from "lucide-react";
import { ListingRowActions } from "@/components/provider/listing-row-actions";
import { PageHeader } from "@/components/workspace/page-header";
import { Photo } from "@/components/shared/photo";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatPrice, priceUnit } from "@/lib/format";
import { pageApi } from "@/lib/session";
import type { ProviderListing } from "@/types";
import { RowsSkeleton } from "@/components/shared/skeletons";
import { Pagination } from "@/components/shared/pagination";
import { paginate } from "@/lib/paginate";

export const metadata: Metadata = { title: "My listings" };

async function SavedNotice({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  if (saved !== "created" && saved !== "updated") return null;
  return (
    <p role="status" className="flex items-center gap-2 rounded-2xl bg-mint px-4 py-3 font-semibold text-forest">
      <CircleCheckIcon className="size-5" aria-hidden="true" />
      {saved === "created" ? "Your listing is live. Travelers can find it in search now." : "Changes saved."}
    </p>
  );
}

async function ListingsTable({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  const { items: listings, ...pages } = paginate(await pageApi<ProviderListing[]>("/listings/mine", "/provider/listings"), page, 10);
  if (pages.total === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border p-8">
        <h2 className="text-lg font-bold">No listings yet</h2>
        <p className="text-muted-foreground">Add a stay or an experience: it appears in search as soon as you save it.</p>
        <Link href="/provider/listings/new" className={buttonVariants()}>
          Create your first listing
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <ul className="flex flex-col gap-2">
        {listings.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-border bg-white p-3 sm:p-4">
            <Photo
              src={l.imageUrls[0]}
              alt=""
              seed={l.id}
              kind={l.type === "STAY" ? "stay" : "experience"}
              className="size-16 shrink-0 rounded-xl"
              compact
            />
            <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={l.isActive ? "success" : "outline"}>{l.isActive ? "Active" : "Hidden"}</Badge>
                <span className="text-xs font-bold text-muted-foreground uppercase">{l.type === "STAY" ? "Stay" : "Experience"}</span>
              </div>
              <Link href={`/listings/${l.id}`} className="truncate font-bold hover:underline">
                {l.title}
              </Link>
              <p className="truncate text-sm text-muted-foreground">
                {l.destination.name}, {l.destination.country.name} · {formatPrice(l.price, l.destination.country.currency)} /{" "}
                {priceUnit(l.type)}
                {l.averageRating !== null && (
                  <>
                    {" "}
                    · <StarIcon className="inline size-3.5 fill-ink align-[-2px] text-ink" aria-hidden="true" />{" "}
                    {l.averageRating.toFixed(1)}
                    <span className="sr-only"> out of 5</span>
                  </>
                )}
              </p>
            </div>
            <ListingRowActions id={l.id} title={l.title} isActive={l.isActive} />
          </li>
        ))}
      </ul>
      <Pagination {...pages} noun="listings" hrefFor={(n) => (n > 1 ? `/provider/listings?page=${n}` : "/provider/listings")} />
    </div>
  );
}

export default function ProviderListingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; page?: string }> }) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Listings"
        description="Hidden listings don't appear in search; their bookings stay valid."
        action={
          <Link href="/provider/listings/new" className={buttonVariants()}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            New listing
          </Link>
        }
      />
      <Suspense>
        <SavedNotice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<RowsSkeleton rows={5} label="Loading your listings" />}>
        <ListingsTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
