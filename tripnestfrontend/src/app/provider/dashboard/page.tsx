import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, PlusIcon } from "lucide-react";
import { PageHeader } from "@/components/workspace/page-header";
import { ReceivedBookingRow } from "@/components/provider/received-booking-row";
import { Photo } from "@/components/shared/photo";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isUpcoming } from "@/lib/booking-status";
import { formatPrice } from "@/lib/format";
import { getCurrentUser, pageApi } from "@/lib/session";
import type { Booking, ProviderListing } from "@/types";

export const metadata: Metadata = { title: "Host dashboard" };

function Stat({ label, value, detail }: { label: string; value: React.ReactNode; detail: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-white p-5">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <div className="text-3xl font-extrabold tracking-[-0.02em]">{value}</div>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}

async function Dashboard() {
  const [me, listings, bookings] = await Promise.all([
    getCurrentUser(),
    pageApi<ProviderListing[]>("/listings/mine", "/provider/dashboard"),
    pageApi<Booking[]>("/bookings/received", "/provider/dashboard"),
  ]);

  // Revenue per currency: a host with listings in two countries earns in two currencies.
  const paid = bookings.filter((b) => b.paymentStatus === "PAID");
  const revenue = new Map<string, number>();
  for (const b of paid) {
    const cur = b.listing.destination.country.currency;
    revenue.set(cur, (revenue.get(cur) ?? 0) + Number(b.totalPrice));
  }

  const upcoming = bookings.filter((b) => isUpcoming(b)).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const awaiting = upcoming.filter((b) => b.paymentStatus === "UNPAID").length;
  const active = listings.filter((l) => l.isActive).length;
  const reviews = listings.reduce((n, l) => n + l.reviewCount, 0);
  const rating = reviews
    ? listings.reduce((sum, l) => sum + (l.averageRating ?? 0) * l.reviewCount, 0) / reviews
    : null;

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title={`Hello, ${me?.firstName ?? "host"}`}
        description="Here's how your listings are doing."
        action={
          <Link href="/provider/listings/new" className={buttonVariants()}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            New listing
          </Link>
        }
      />

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat
          label="Revenue"
          value={
            revenue.size === 0 ? (
              "0"
            ) : (
              <span className="flex flex-col">
                {[...revenue].map(([cur, amount]) => (
                  <span key={cur}>{formatPrice(amount, cur)}</span>
                ))}
              </span>
            )
          }
          detail={`From ${paid.length} paid ${paid.length === 1 ? "booking" : "bookings"}`}
        />
        <Stat label="Upcoming bookings" value={upcoming.length} detail={`${awaiting} awaiting payment`} />
        <Stat label="Active listings" value={active} detail={`${listings.length - active} hidden`} />
        <Stat
          label="Rating"
          value={rating === null ? "–" : `${rating.toFixed(1)} ★`}
          detail={reviews ? `${reviews} ${reviews === 1 ? "review" : "reviews"}` : "No reviews yet"}
        />
      </section>

      <section aria-labelledby="coming-up" className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="coming-up" className="text-xl font-extrabold">
            Coming up
          </h2>
          <Link href="/provider/bookings" className="flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
            All bookings <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>
        {upcoming.length ? (
          <ul className="flex flex-col gap-2">
            {upcoming.slice(0, 5).map((b) => (
              <ReceivedBookingRow key={b.id} booking={b} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">No upcoming bookings yet.</p>
        )}
      </section>

      <section aria-labelledby="your-listings" className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="your-listings" className="text-xl font-extrabold">
            Your listings
          </h2>
          <Link href="/provider/listings" className="flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
            Manage <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>
        {listings.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {listings.slice(0, 6).map((l) => (
              <li key={l.id}>
                <Link href={`/provider/listings/${l.id}/edit`} className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3 hover:border-forest">
                  <Photo src={l.imageUrls[0]} alt="" seed={l.id} kind={l.type === "STAY" ? "stay" : "experience"} className="size-14 shrink-0 rounded-xl" compact />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-bold">{l.title}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {l.isActive ? "Active" : "Hidden"} · {formatPrice(l.price, l.destination.country.currency)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border p-6">
            <p className="text-muted-foreground">You haven&apos;t listed anything yet.</p>
            <Link href="/provider/listings/new" className={buttonVariants({ variant: "outline" })}>
              Create your first listing
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-10">
      <Skeleton className="h-12 w-64" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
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
