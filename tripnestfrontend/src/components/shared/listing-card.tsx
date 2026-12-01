import Link from "next/link";
import { StarIcon } from "lucide-react";
import { formatPrice, priceUnit } from "@/lib/format";
import type { ListingSummary } from "@/types";
import { Photo } from "./photo";

export function ListingCard({ listing }: { listing: ListingSummary }) {
  const { destination } = listing;
  const isStay = listing.type === "STAY";
  return (
    <Link href={`/listings/${listing.id}`} className="group flex flex-col gap-3 rounded-2xl outline-offset-4">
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
          {listing.averageRating !== null ? (
            <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
              <StarIcon className="size-3.5 fill-ink" aria-hidden="true" />
              {listing.averageRating.toFixed(1)}
              <span className="sr-only">out of 5 from {listing.reviewCount} reviews</span>
            </span>
          ) : (
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">New</span>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {destination.name}, {destination.country.name}
          {isStay ? ` · up to ${listing.maxGuests} guests` : listing.durationHours ? ` · ${listing.durationHours} h` : ""}
        </p>
        <p className="text-[15px]">
          <span className="font-bold">{formatPrice(listing.price, destination.country.currency)}</span>{" "}
          <span className="text-muted-foreground">/ {priceUnit(listing.type)}</span>
        </p>
      </div>
    </Link>
  );
}
