import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, PlusIcon } from "lucide-react";
import { PageHeader } from "@/components/workspace/page-header";
import { ReceivedBookingRow } from "@/components/provider/received-booking-row";
import { Photo } from "@/components/shared/photo";
import { buttonVariants } from "@/components/ui/button";
import { HeaderSkeleton, RowsSkeleton, StatsSkeleton } from "@/components/shared/skeletons";
import { getMessages } from "@/i18n/server";
import { isUpcoming } from "@/lib/booking-status";
import { hostKeeps } from "@/lib/cancellation";
import { formatPrice } from "@/lib/format";
import { getCurrentUser, pageApi } from "@/lib/session";
import type { Booking, ProviderListing } from "@/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).host.dashboardTitle };
}

function Stat({ label, value, detail }: { label: string; value: React.ReactNode; detail: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <div className="text-2xl font-extrabold tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-3xl">{value}</div>
      <div className="text-sm text-muted-foreground">{detail}</div>
    </div>
  );
}

async function Dashboard() {
  const [m, me, listings, bookings] = await Promise.all([
    getMessages(),
    getCurrentUser(),
    pageApi<ProviderListing[]>("/listings/mine", "/provider/dashboard"),
    pageApi<Booking[]>("/bookings/received", "/provider/dashboard"),
  ]);

  // Revenue per currency: a host with listings in two countries earns in two currencies.
  // What was paid and not refunded: a late cancellation the policy doesn't refund still counts.
  const revenue = new Map<string, number>();
  const paid = bookings.filter((b) => hostKeeps(b) > 0);
  for (const b of paid) {
    const kept = hostKeeps(b);
    const cur = b.listing.destination.country.currency;
    revenue.set(cur, (revenue.get(cur) ?? 0) + kept);
  }

  const upcoming = bookings.filter((b) => isUpcoming(b)).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const awaiting = upcoming.filter((b) => b.paymentStatus === "UNPAID").length;
  const active = listings.filter((l) => l.isActive).length;
  const reviews = listings.reduce((n, l) => n + l.reviewCount, 0);
  const rating = reviews
    ? listings.reduce((sum, l) => sum + (l.averageRating ?? 0) * l.reviewCount, 0) / reviews
    : null;

  const t = m.host;
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title={t.hello(me?.firstName ?? t.defaultName)}
        description={t.doing}
        action={
          <Link href="/provider/listings/new" className={buttonVariants()}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t.newListing}
          </Link>
        }
      />

      <section aria-label={t.keyNumbers} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat
          label={t.revenue}
          value={
            revenue.size === 0 ? (
              "0"
            ) : (
              <span className="flex flex-col">
                {[...revenue].map(([cur, amount]) => (
                  <span key={cur}>{formatPrice(amount, cur, m.locale)}</span>
                ))}
              </span>
            )
          }
          detail={
            <Link href="/provider/earnings" className="font-semibold text-forest hover:underline">
              {t.fromPaid(paid.length)} · {t.seeEarnings}
            </Link>
          }
        />
        <Stat label={t.upcomingBookings} value={upcoming.length} detail={t.awaiting(awaiting)} />
        <Stat label={t.activeListings} value={active} detail={t.hiddenCount(listings.length - active)} />
        <Stat
          label={t.rating}
          value={rating === null ? "–" : `${rating.toFixed(1)} ★`}
          detail={reviews ? t.reviewCount(reviews) : t.noReviews}
        />
      </section>

      <section aria-labelledby="coming-up" className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="coming-up" className="text-xl font-extrabold">
            {t.comingUp}
          </h2>
          <Link href="/provider/bookings" className="flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
            {t.allBookings} <ArrowRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
        {upcoming.length ? (
          <ul className="flex flex-col gap-2">
            {upcoming.slice(0, 5).map((b) => (
              <ReceivedBookingRow key={b.id} booking={b} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">{t.noUpcoming}</p>
        )}
      </section>

      <section aria-labelledby="your-listings" className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="your-listings" className="text-xl font-extrabold">
            {t.yourListings}
          </h2>
          <Link href="/provider/listings" className="flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
            {t.manage} <ArrowRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
        {listings.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {listings.slice(0, 6).map((l) => (
              <li key={l.id} className="min-w-0">
                <Link href={`/provider/listings/${l.id}/edit`} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 hover:border-forest">
                  <Photo src={l.imageUrls[0]} alt="" seed={l.id} kind={l.type === "STAY" ? "stay" : "experience"} className="size-14 shrink-0 rounded-xl" compact />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-bold">{l.title}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {l.isActive ? t.active : t.hidden} · {formatPrice(l.price, l.destination.country.currency, m.locale)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border p-6">
            <p className="text-muted-foreground">{t.nothingListed}</p>
            <Link href="/provider/listings/new" className={buttonVariants({ variant: "outline" })}>
              {t.firstListing}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

async function DashboardSkeleton() {
  const t = (await getMessages()).host;
  return (
    <div role="status" aria-label={t.loadingDashboard} className="flex flex-col gap-10">
      <HeaderSkeleton action />
      <StatsSkeleton />
      <RowsSkeleton rows={3} thumb="date" />
    </div>
  );
}

export default function ProviderDashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
