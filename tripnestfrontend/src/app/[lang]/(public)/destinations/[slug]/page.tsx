import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRightIcon } from "lucide-react";
import { ListingCard } from "@/components/shared/listing-card";
import { Photo } from "@/components/shared/photo";
import { SectionHeading } from "@/components/shared/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n/server";
import { api, ApiError, tryApi } from "@/lib/api";
import type { Country, ListingSummary, Paginated } from "@/types";

type DestinationDetail = {
  id: number;
  name: string;
  slug: string;
  region: string;
  description: string;
  imageUrl: string | null;
  country: Country;
};

async function getDestination(slug: string) {
  try {
    return await api<DestinationDetail>(`/destinations/${encodeURIComponent(slug)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await getDestination(slug);
  return { title: `${d.name}, ${d.country.name}`, description: d.description };
}

async function DestinationContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [m, d, listings] = await Promise.all([
    getMessages(),
    getDestination(slug),
    tryApi<Paginated<ListingSummary>>(`/listings?destination=${encodeURIComponent(slug)}&pageSize=24`),
  ]);
  const items = listings?.items ?? [];
  const stays = items.filter((l) => l.type === "STAY");
  const experiences = items.filter((l) => l.type === "EXPERIENCE");
  const t = m.destinations;

  return (
    <>
      <nav aria-label={t.breadcrumb}>
        <ol className="flex flex-wrap items-center gap-1 text-sm font-semibold text-muted-foreground">
          <li>
            <Link href="/destinations" className="hover:text-forest hover:underline">
              {t.title}
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRightIcon className="size-3.5 rtl:rotate-180" />
          </li>
          <li>
            <Link href={`/destinations?country=${d.country.slug}`} className="hover:text-forest hover:underline">
              {d.country.name}
            </Link>
          </li>
        </ol>
      </nav>

      <section className="grid items-center gap-8 pt-6 lg:grid-cols-2 lg:gap-14">
        <div className="flex flex-col gap-4">
          <p className="text-sm font-bold tracking-wide text-forest uppercase">
            {d.region}, {d.country.name}
          </p>
          <h1 className="font-display text-5xl leading-[1.02] tracking-[-0.02em] sm:text-6xl">{d.name}</h1>
          <p className="max-w-prose text-lg leading-relaxed text-muted-foreground">{d.description}</p>
          <p className="font-semibold">
            {t.stays(stays.length)} · {t.experiences(experiences.length)} · {m.home.pricesIn(d.country.currency)}
          </p>
        </div>
        <Photo src={d.imageUrl} alt={d.name} seed={d.id} className="aspect-[4/3] rounded-[32px]" />
      </section>

      {items.length === 0 && (
        <p className="mt-14 rounded-2xl border border-dashed border-border p-6 text-muted-foreground">
          {t.noListings}
        </p>
      )}
      {stays.length > 0 && (
        <section className="flex flex-col gap-6 pt-16">
          <SectionHeading title={t.staysIn(d.name)} href={`/listings?type=STAY&destination=${d.slug}`} linkLabel={m.home.seeAll} />
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {stays.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        </section>
      )}
      {experiences.length > 0 && (
        <section className="flex flex-col gap-6 pt-16">
          <SectionHeading title={t.thingsToDo(d.name)} href={`/listings?type=EXPERIENCE&destination=${d.slug}`} linkLabel={m.home.seeAll} />
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {experiences.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default function DestinationPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="grid gap-8 pt-6 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <Skeleton className="h-14 w-2/3" />
              <Skeleton className="h-24" />
            </div>
            <Skeleton className="aspect-[4/3] rounded-[32px]" />
          </div>
        }
      >
        <DestinationContent params={params} />
      </Suspense>
    </div>
  );
}
