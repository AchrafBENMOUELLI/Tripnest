import { Suspense } from "react";
import type { Metadata } from "next";
import { ListingsView, ListingsViewSkeleton } from "@/components/listings/listings-view";
import { getMessages } from "@/i18n/server";
import { readListingFilters, type SearchParams } from "@/lib/search-params";

export async function generateMetadata(): Promise<Metadata> {
  const m = await getMessages();
  return { title: m.search.metaTitle, description: m.search.metaDescription };
}

async function Results({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filters = readListingFilters(await searchParams);
  return <ListingsView filters={filters} />;
}

export default function ListingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 lg:px-8">
      <Suspense fallback={<ListingsViewSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
