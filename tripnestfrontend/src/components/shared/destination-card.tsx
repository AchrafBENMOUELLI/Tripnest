import Link from "next/link";
import { getMessages } from "@/i18n/server";
import type { Destination } from "@/types";
import { Photo } from "./photo";

export async function DestinationCard({ destination }: { destination: Destination }) {
  const count = destination._count?.listings ?? 0;
  const t = (await getMessages()).home;
  return (
    <Link href={`/destinations/${destination.slug}`} className="group flex flex-col gap-3 rounded-2xl outline-offset-4">
      <Photo
        src={destination.imageUrl}
        alt={destination.name}
        seed={destination.id}
        className="aspect-[4/5] rounded-2xl transition-transform duration-300 group-hover:scale-[1.015]"
      />
      <div>
        <h3 className="font-bold">{destination.name}</h3>
        <p className="text-sm text-muted-foreground">
          {destination.country.name} · {t.places(count)}
        </p>
      </div>
    </Link>
  );
}
