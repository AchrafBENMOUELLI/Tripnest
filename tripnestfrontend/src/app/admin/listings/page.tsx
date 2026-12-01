import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ListingRowActions } from "@/components/provider/listing-row-actions";
import { PageHeader } from "@/components/workspace/page-header";
import { Photo } from "@/components/shared/photo";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice, priceUnit } from "@/lib/format";
import { pageApi } from "@/lib/session";
import type { ProviderListing } from "@/types";

export const metadata: Metadata = { title: "All listings" };

async function AllListings() {
  const listings = await pageApi<ProviderListing[]>("/listings/all", "/admin/listings");
  return (
    <ul className="flex flex-col gap-2">
      {listings.map((l) => (
        <li key={l.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-border bg-white p-3 sm:p-4">
          <Photo src={l.imageUrls[0]} alt="" seed={l.id} kind={l.type === "STAY" ? "stay" : "experience"} className="size-14 shrink-0 rounded-xl" compact />
          <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
            <div className="flex items-center gap-2">
              <Badge variant={l.isActive ? "success" : "outline"}>{l.isActive ? "Active" : "Hidden"}</Badge>
              <span className="text-xs font-bold text-muted-foreground uppercase">{l.type === "STAY" ? "Stay" : "Experience"}</span>
            </div>
            <Link href={`/listings/${l.id}`} className="truncate font-bold hover:underline">
              {l.title}
            </Link>
            <p className="truncate text-sm text-muted-foreground">
              by {l.provider.firstName} {l.provider.lastName} · {l.destination.name}, {l.destination.country.name} ·{" "}
              {formatPrice(l.price, l.destination.country.currency)} / {priceUnit(l.type)}
            </p>
          </div>
          <ListingRowActions id={l.id} title={l.title} isActive={l.isActive} editable={false} />
        </li>
      ))}
    </ul>
  );
}

export default function AdminListingsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Listings" description="Every listing from every host. Hide anything that shouldn't be in search." />
      <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
        <AllListings />
      </Suspense>
    </div>
  );
}
