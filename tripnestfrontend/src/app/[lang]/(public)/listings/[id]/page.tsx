import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRightIcon, ClockIcon, MapPinIcon, StarIcon, UsersIcon } from "lucide-react";
import { BookingCard } from "@/components/listings/booking-card";
import { PlaceMap } from "@/components/map/leaflet-map";
import { ListingGallery } from "@/components/listings/listing-gallery";
import { FavoriteButton } from "@/components/shared/favorite-button";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ReviewsList } from "@/components/listings/reviews-list";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { authApi, getFavoriteIds, getToken } from "@/lib/session";
import { readListingFilters, type SearchParams } from "@/lib/search-params";
import { getMessages } from "@/i18n/server";
import { formatPrice } from "@/lib/format";
import type { ListingDetail, TripSummary } from "@/types";

async function getListing(id: string) {
  if (!/^\d+$/.test(id)) notFound();
  try {
    return await api<ListingDetail>(`/listings/${id}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListing(id);
  return { title: listing.title, description: listing.description.slice(0, 160) };
}

/** The signed-in traveler's trips, for the booking card's "Add to a trip" (none when signed out). */
async function myTrips() {
  if (!(await getToken())) return [];
  return authApi<TripSummary[]>("/trips").catch(() => []);
}

async function ListingContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const initial = readListingFilters(query); // dates and guests from the search
  const [listing, favorites, trips, m] = await Promise.all([getListing(id), getFavoriteIds(), myTrips(), getMessages()]);
  const { destination, provider } = listing;
  const { country } = destination;
  const isStay = listing.type === "STAY";

  const facts = [
    { icon: UsersIcon, label: isStay ? m.listing.upToGuests(listing.maxGuests) : m.listing.groupsOfUpTo(listing.maxGuests) },
    listing.durationHours ? { icon: ClockIcon, label: m.listing.hours(listing.durationHours) } : null,
    { icon: MapPinIcon, label: listing.address ? `${listing.address}, ${destination.name}` : `${destination.name}, ${country.name}` },
  ].filter((f) => f !== null);

  return (
    <>
      <div className="flex flex-col gap-6">
        <nav aria-label={m.listing.breadcrumb}>
          <ol className="flex flex-wrap items-center gap-1 text-sm font-semibold text-muted-foreground">
            <li>
              <Link href={`/listings?country=${country.slug}`} className="hover:text-forest hover:underline">
                {country.name}
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRightIcon className="size-3.5 rtl:rotate-180" />
            </li>
            <li>
              <Link href={`/listings?destination=${destination.slug}`} className="hover:text-forest hover:underline">
                {destination.name}
              </Link>
            </li>
          </ol>
        </nav>

        <div className="flex flex-col gap-3">
          <h1 className="font-display text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">{listing.title}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.9375rem]">
            <Badge variant="secondary">{isStay ? m.listing.stay : m.listing.experience}</Badge>
            {listing.averageRating !== null ? (
              <a href="#reviews" className="flex items-center gap-1 font-semibold hover:underline">
                <StarIcon className="size-4 fill-ink" aria-hidden="true" />
                {listing.averageRating.toFixed(1)}
                <span className="font-normal text-muted-foreground">
                  ({m.listing.reviewCount(listing.reviewCount)})
                </span>
              </a>
            ) : (
              <span className="font-semibold text-muted-foreground">{m.listing.newListing}</span>
            )}
            <span className="text-muted-foreground">
              {destination.name}, {country.name}
            </span>
            <FavoriteButton
              listingId={listing.id}
              title={listing.title}
              initialSaved={favorites.has(listing.id)}
              variant="inline"
              className="ms-auto"
            />
          </div>
        </div>

        <ListingGallery title={listing.title} images={listing.imageUrls} seed={listing.id} kind={isStay ? "stay" : "experience"} />
      </div>

      <div className="grid items-start gap-12 pt-10 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-4">
            <UserAvatar user={provider} className="size-14 text-lg" />
            <div>
              <p className="text-lg font-bold">{m.listing.hostedBy(provider.firstName)}</p>
              <p className="text-muted-foreground">{m.listing.localHostIn(destination.name)}</p>
            </div>
          </div>

          <Separator />

          <ul className="flex flex-col gap-4">
            {facts.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-mint text-forest">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="font-semibold">{label}</span>
              </li>
            ))}
          </ul>

          <Separator />

          <section aria-labelledby="about" className="flex flex-col gap-3">
            <h2 id="about" className="text-2xl font-extrabold tracking-[-0.02em]">
              {isStay ? m.listing.aboutStay : m.listing.aboutExperience}
            </h2>
            <p className="max-w-prose text-[1.0625rem] leading-relaxed whitespace-pre-line text-ink/85">{listing.description}</p>
          </section>

          <Separator />

          {listing.latitude !== null && listing.longitude !== null && (
            <>
              <section aria-labelledby="where" className="flex flex-col gap-4">
                <h2 id="where" className="text-2xl font-extrabold tracking-[-0.02em]">
                  {m.listing.whereYouWillBe}
                </h2>
                <PlaceMap
                  latitude={listing.latitude}
                  longitude={listing.longitude}
                  label={formatPrice(listing.price, country.currency, m.locale)}
                  className="h-80"
                />
                <p className="text-muted-foreground">
                  {listing.address ? `${listing.address}, ${destination.name}` : `${destination.name}, ${country.name}`}
                </p>
              </section>
              <Separator />
            </>
          )}

          <section aria-labelledby="cancellation" className="flex flex-col gap-2">
            <h2 id="cancellation" className="text-2xl font-extrabold tracking-[-0.02em]">
              {m.cancellation.title}
            </h2>
            <p className="text-[1.0625rem] font-semibold">{m.cancellation.names[listing.cancellationPolicy]}</p>
            <p className="max-w-prose text-ink/85">
              {m.cancellation.rules[listing.cancellationPolicy]} {m.cancellation.hostCancels}
            </p>
          </section>

          <Separator />

          <ReviewsList
            hostName={provider.firstName}
            reviews={listing.reviews}
            averageRating={listing.averageRating}
            reviewCount={listing.reviewCount}
            summary={
              listing.reviewSummary
                ? { text: listing.reviewSummary, highlights: listing.reviewSummaryHighlights, count: listing.reviewSummaryCount }
                : null
            }
          />
        </div>

        <aside className="lg:sticky lg:top-24">
          <BookingCard
            listingId={listing.id}
            type={listing.type}
            price={listing.price}
            weekendPrice={listing.weekendPrice}
            cancellationPolicy={listing.cancellationPolicy}
            currency={country.currency}
            maxGuests={listing.maxGuests}
            initial={initial}
            trips={trips}
          />
        </aside>
      </div>

      {/* Phones: the price and a shortcut to the booking form stay at the bottom of the screen. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <p>
            <span className="text-lg font-extrabold whitespace-nowrap">{formatPrice(listing.price, country.currency, m.locale)}</span>{" "}
            <span className="text-muted-foreground">/ {isStay ? m.common.perNight : m.common.perPerson}</span>
          </p>
          <a href={`#book-${listing.id}`} className={buttonVariants()}>
            {isStay ? m.listing.chooseDates : m.listing.chooseDate}
          </a>
        </div>
      </div>
    </>
  );
}

function ListingSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-12 w-3/4 max-w-xl" />
      <Skeleton className="h-5 w-64" />
      <Skeleton className="aspect-[4/3] rounded-3xl md:aspect-auto md:h-[460px]" />
      <div className="grid gap-12 pt-4 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-14 w-60" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    </div>
  );
}

export default function ListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-28 sm:px-6 lg:px-8 lg:pb-20">
      <Suspense fallback={<ListingSkeleton />}>
        <ListingContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
