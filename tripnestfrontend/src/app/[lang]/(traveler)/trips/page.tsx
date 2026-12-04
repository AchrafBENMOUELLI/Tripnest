import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MapIcon, PlusIcon } from "lucide-react";
import { Photo } from "@/components/shared/photo";
import { buttonVariants } from "@/components/ui/button";
import { formatDays, nightsBetween } from "@/lib/dates";
import { getMessages } from "@/i18n/server";
import { getCurrentUser, pageApi } from "@/lib/session";
import type { TripSummary } from "@/types";
import { WideCardsSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).trips.title };
}

async function TripsGrid() {
  const [trips, m, me] = await Promise.all([pageApi<TripSummary[]>("/trips", "/trips"), getMessages(), getCurrentUser()]);
  const t = m.trips;
  if (trips.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
          <MapIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">{t.noneTitle}</h2>
          <p className="text-muted-foreground">{t.noneText}</p>
        </div>
        <Link href="/trips/new" className={buttonVariants()}>
          {t.plan}
        </Link>
      </div>
    );
  }
  return (
    <ul className="grid gap-6 sm:grid-cols-2">
      {trips.map((trip) => {
        const days = nightsBetween(trip.startDate, trip.endDate) + 1;
        return (
          <li key={trip.id}>
            <Link href={`/trips/${trip.id}`} className="group flex flex-col gap-3 rounded-3xl outline-offset-4">
              <Photo src={trip.destinations[0]?.imageUrl} alt="" seed={trip.id} className="aspect-[16/9] rounded-3xl transition-transform group-hover:scale-[1.01]" />
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-bold">{trip.title}</h2>
                <p className="text-muted-foreground">
                  {formatDays(trip.startDate, trip.endDate, m.locale)} · {t.days(days)} · {t.bookings(trip._count.bookings)}
                </p>
                {trip.user.id !== me?.id ? (
                  <p className="text-sm font-semibold text-sand-deep">{t.sharedBy(trip.user.firstName)}</p>
                ) : (
                  trip._count.members > 0 && <p className="text-sm font-semibold text-sand-deep">{t.withFriends(trip._count.members)}</p>
                )}
                {trip.destinations.length > 0 && (
                  <p className="text-sm font-semibold text-forest">{trip.destinations.map((d) => d.name).join(" · ")}</p>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function TripsPage() {
  const m = await getMessages();
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{m.trips.title}</h1>
          <p className="text-muted-foreground">{m.trips.intro}</p>
        </div>
        <Link href="/trips/new" className={buttonVariants()}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {m.trips.newTrip}
        </Link>
      </div>
      <Suspense
        fallback={<WideCardsSkeleton />}
      >
        <TripsGrid />
      </Suspense>
    </div>
  );
}
