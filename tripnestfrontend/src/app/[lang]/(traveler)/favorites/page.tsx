import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { HeartIcon } from "lucide-react";
import { ListingCard } from "@/components/shared/listing-card";
import { buttonVariants } from "@/components/ui/button";
import { getMessages } from "@/i18n/server";
import { pageApi } from "@/lib/session";
import type { Favorite } from "@/types";
import { ListingGridSkeleton } from "@/components/shared/skeletons";
import { Pagination } from "@/components/shared/pagination";
import { paginate } from "@/lib/paginate";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).favorites.title };
}

async function FavoritesGrid({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const [{ page }, m] = await Promise.all([searchParams, getMessages()]);
  const t = m.favorites;
  const { items: favorites, ...pages } = paginate(await pageApi<Favorite[]>("/users/me/favorites", "/favorites"), page, 12);
  if (pages.total === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
          <HeartIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">{t.emptyTitle}</h2>
          <p className="text-muted-foreground">{t.emptyText}</p>
        </div>
        <Link href="/listings" className={buttonVariants()}>
          {m.bookings.explore}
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
            {!f.listing.isActive && <p className="text-sm font-semibold text-warning">{t.paused}</p>}
          </div>
        ))}
      </div>
      <Pagination {...pages} hrefFor={(n) => (n > 1 ? `/favorites?page=${n}` : "/favorites")} />
    </div>
  );
}

export default async function FavoritesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const t = (await getMessages()).favorites;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{t.title}</h1>
        <p className="text-muted-foreground">{t.intro}</p>
      </div>
      <Suspense fallback={<ListingGridSkeleton count={3} className="sm:grid-cols-2 lg:grid-cols-3" />}>
        <FavoritesGrid searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
