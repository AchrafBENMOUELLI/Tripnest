import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { HeartIcon } from "lucide-react";
import { ListingCard } from "@/components/shared/listing-card";
import { buttonVariants } from "@/components/ui/button";
import { pageApi } from "@/lib/session";
import type { Favorite } from "@/types";
import { ListingGridSkeleton } from "@/components/shared/skeletons";
import { Pagination } from "@/components/shared/pagination";
import { paginate } from "@/lib/paginate";

export const metadata: Metadata = { title: "Favorites" };

async function FavoritesGrid({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  const { items: favorites, ...pages } = paginate(await pageApi<Favorite[]>("/users/me/favorites", "/favorites"), page, 12);
  if (pages.total === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
          <HeartIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">Nothing saved yet</h2>
          <p className="text-muted-foreground">Tap the heart on any stay or experience to keep it here.</p>
        </div>
        <Link href="/listings" className={buttonVariants()}>
          Start exploring
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-12">
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {favorites.map((f) => (
          <div key={f.listingId} className="flex flex-col gap-2">
            <ListingCard listing={f.listing} saved />
            {!f.listing.isActive && <p className="text-sm font-semibold text-warning">The host has paused this listing.</p>}
          </div>
        ))}
      </div>
      <Pagination {...pages} noun="saved places" hrefFor={(n) => (n > 1 ? `/favorites?page=${n}` : "/favorites")} />
    </div>
  );
}

export default function FavoritesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">Favorites</h1>
        <p className="text-muted-foreground">Places you saved for later.</p>
      </div>
      <Suspense fallback={<ListingGridSkeleton count={3} className="sm:grid-cols-2 lg:grid-cols-3" />}>
        <FavoritesGrid searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
