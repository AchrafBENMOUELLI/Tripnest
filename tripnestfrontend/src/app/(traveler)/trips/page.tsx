import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MapIcon, PlusIcon } from "lucide-react";
import { Photo } from "@/components/shared/photo";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDays, nightsBetween } from "@/lib/dates";
import { pageApi } from "@/lib/session";
import type { TripSummary } from "@/types";

export const metadata: Metadata = { title: "My trips" };

async function TripsGrid() {
  const trips = await pageApi<TripSummary[]>("/trips", "/trips");
  if (trips.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
          <MapIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">No trips yet</h2>
          <p className="text-muted-foreground">Create a trip, then add your stays and experiences to see every day at a glance.</p>
        </div>
        <Link href="/trips/new" className={buttonVariants()}>
          Plan a trip
        </Link>
      </div>
    );
  }
  return (
    <ul className="grid gap-6 sm:grid-cols-2">
      {trips.map((t) => {
        const days = nightsBetween(t.startDate, t.endDate) + 1;
        return (
          <li key={t.id}>
            <Link href={`/trips/${t.id}`} className="group flex flex-col gap-3 rounded-3xl outline-offset-4">
              <Photo src={t.destinations[0]?.imageUrl} alt="" seed={t.id} className="aspect-[16/9] rounded-3xl transition-transform group-hover:scale-[1.01]" />
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-bold">{t.title}</h2>
                <p className="text-muted-foreground">
                  {formatDays(t.startDate, t.endDate)} · {days} {days === 1 ? "day" : "days"} · {t._count.bookings}{" "}
                  {t._count.bookings === 1 ? "booking" : "bookings"}
                </p>
                {t.destinations.length > 0 && (
                  <p className="text-sm font-semibold text-forest">{t.destinations.map((d) => d.name).join(" · ")}</p>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function TripsPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">My trips</h1>
          <p className="text-muted-foreground">Group your bookings into trips and plan each day.</p>
        </div>
        <Link href="/trips/new" className={buttonVariants()}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          New trip
        </Link>
      </div>
      <Suspense
        fallback={
          <div className="grid gap-6 sm:grid-cols-2">
            <Skeleton className="aspect-[16/9] rounded-3xl" />
            <Skeleton className="aspect-[16/9] rounded-3xl" />
          </div>
        }
      >
        <TripsGrid />
      </Suspense>
    </div>
  );
}
