import Link from "next/link";
import { StarIcon } from "lucide-react";
import { getMessages } from "@/i18n/server";
import { formatPrice } from "@/lib/format";
import { getFavoriteIds } from "@/lib/session";
import type { ListingCardData } from "@/types";
import { FavoriteButton } from "./favorite-button";
import { Photo } from "./photo";

/**
 * A listing in a grid. The heart sits outside the link (a button inside a link isn't valid HTML).
 * `saved` can be passed in; otherwise it's read from the signed-in user's favorites (cached per request).
 */
export async function ListingCard({
  listing,
  saved,
  query = "",
}: {
  listing: ListingCardData;
  saved?: boolean;
  /** e.g. "?checkIn=...&guests=2": the listing page pre-fills its booking card with it. */
  query?: string;
}) {
  const { destination } = listing;
  const isStay = listing.type === "STAY";
  const [favorites, m] = await Promise.all([saved === undefined ? getFavoriteIds() : null, getMessages()]);
  const isSaved = saved ?? favorites!.has(listing.id);
  const detail = isStay
    ? listing.maxGuests
      ? ` · ${m.search.upToGuestsShort(listing.maxGuests)}`
      : ""
    : listing.durationHours
      ? ` · ${m.search.hoursShort(listing.durationHours)}`
      : "";

  return (
    <div className="group relative">
      <Link href={`/listings/${listing.id}${query}`} className="flex flex-col gap-3 rounded-2xl outline-offset-4">
        <Photo
          src={listing.imageUrls[0]}
          alt={listing.title}
          seed={listing.id}
          kind={isStay ? "stay" : "experience"}
          className="aspect-square rounded-2xl transition-transform duration-300 group-hover:scale-[1.015]"
        />
        <div className="flex flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold leading-snug">{listing.title}</h3>
            {listing.averageRating === undefined ? null : listing.averageRating !== null ? (
              <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
                <StarIcon className="size-3.5 fill-ink" aria-hidden="true" />
                {listing.averageRating.toFixed(1)}
                <span className="sr-only">{m.search.ratingFrom(listing.reviewCount ?? 0)}</span>
              </span>
            ) : (
              <span className="shrink-0 text-sm font-semibold text-muted-foreground">{m.search.new}</span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {destination.name}, {destination.country.name}
            {detail}
          </p>
          <p className="text-[0.9375rem]">
            <span className="font-bold whitespace-nowrap">{formatPrice(listing.price, destination.country.currency, m.locale)}</span>{" "}
            <span className="text-muted-foreground">/ {isStay ? m.common.perNight : m.common.perPerson}</span>
          </p>
        </div>
      </Link>
      <FavoriteButton listingId={listing.id} title={listing.title} initialSaved={isSaved} className="absolute end-3 top-3" />
    </div>
  );
}
