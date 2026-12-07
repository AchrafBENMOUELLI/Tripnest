import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, LockIcon } from "lucide-react";
import { CalendarListingPicker, CloseDaysForm, ReopenButton } from "@/components/provider/calendar-controls";
import { FormSkeleton } from "@/components/shared/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/page-header";
import { getMessages } from "@/i18n/server";
import { monthGrid, readMonth, shiftMonth, type CalendarDay } from "@/lib/calendar";
import { formatDays, formatMonth } from "@/lib/dates";
import { pageApi } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { ListingCalendar, ProviderListing } from "@/types";

type Search = Promise<{ listing?: string; month?: string }>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).calendar.title };
}

function Cell({ day, today, maxGuests, closedLabel }: { day: CalendarDay; today: string; maxGuests: number; closedLabel: string }) {
  const past = day.date < today;
  const full = day.taken >= maxGuests;
  return (
    <div
      className={cn(
        "flex min-h-20 flex-col gap-1 rounded-xl border p-1.5 text-start sm:min-h-24 sm:p-2",
        day.closed
          ? "border-sand-deep/40 bg-[repeating-linear-gradient(135deg,var(--color-sand)_0_6px,transparent_6px_12px)]"
          : day.stay?.confirmed || (day.taken > 0 && !day.pendingOnly)
            ? "border-forest bg-mint"
            : day.stay || day.taken > 0
              ? "border-sand-deep border-dashed bg-sand/40"
              : "border-border bg-card",
        past && "opacity-45",
      )}
    >
      <span className={cn("text-sm font-bold", day.date === today && "flex size-6 items-center justify-center rounded-full bg-brand text-on-brand")}>
        {Number(day.date.slice(8))}
      </span>
      {day.closed && (
        <span className="flex items-center gap-1 truncate text-[0.6875rem] font-semibold text-ink/80 sm:text-xs" title={day.closed.reason ?? undefined}>
          <LockIcon className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{day.closed.reason ?? closedLabel}</span>
        </span>
      )}
      {day.stay?.arrives && <span className="truncate text-[0.6875rem] font-bold text-forest sm:text-xs">{day.stay.name}</span>}
      {day.taken > 0 && (
        <span className={cn("text-[0.6875rem] font-bold sm:text-xs", full ? "text-danger" : "text-forest")}>
          {day.taken}/{maxGuests}
        </span>
      )}
    </div>
  );
}

async function CalendarView({ searchParams }: { searchParams: Search }) {
  const [query, listings, m] = await Promise.all([
    searchParams,
    pageApi<ProviderListing[]>("/listings/mine", "/provider/calendar"),
    getMessages(),
  ]);
  const t = m.calendar;
  if (listings.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">
        {t.noListings}{" "}
        <Link href="/provider/listings/new" className="font-semibold text-forest hover:underline">
          {m.listingForm.publish}
        </Link>
      </p>
    );
  }
  const listing = listings.find((l) => String(l.id) === query.listing) ?? listings[0];
  const month = readMonth(query.month);
  const calendar = await pageApi<ListingCalendar>(`/listings/${listing.id}/calendar?month=${month}`, "/provider/calendar");
  const cells = monthGrid(calendar, month);
  const today = new Date().toISOString().slice(0, 10);
  const href = (mm: string) => `/provider/calendar?listing=${listing.id}&month=${mm}`;
  const days$ = (start: string, end?: string | null) => formatDays(start, end, m.locale);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <CalendarListingPicker listings={listings.map((l) => ({ id: l.id, title: l.title }))} value={listing.id} month={month} />
        <div className="flex max-w-full items-center gap-2">
          <Link href={href(shiftMonth(month, -1))} aria-label={t.previousMonth} className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronLeftIcon className="rtl:rotate-180" aria-hidden="true" />
          </Link>
          <h2 className="min-w-0 flex-1 text-center text-xl font-extrabold capitalize sm:min-w-40 sm:flex-none" aria-live="polite">
            {formatMonth(`${month}-01`, m.locale)}
          </h2>
          <Link href={href(shiftMonth(month, 1))} aria-label={t.nextMonth} className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronRightIcon className="rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <section aria-label={formatMonth(`${month}-01`, m.locale)} className="flex flex-col gap-3">
        <div className="grid grid-cols-7 gap-1 sm:gap-2" role="presentation">
          {t.weekdays.map((d) => (
            <span key={d} className="truncate px-1 text-xs font-bold text-muted-foreground">
              {d}
            </span>
          ))}
          {cells.map((day, i) =>
            day ? (
              <Cell key={day.date} day={day} today={today} maxGuests={calendar.listing.maxGuests} closedLabel={t.closed} />
            ) : (
              <span key={`empty-${i}`} aria-hidden="true" />
            ),
          )}
        </div>
        <ul className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <span className="size-4 rounded border border-forest bg-mint" aria-hidden="true" />
            {t.legendBooked}
          </li>
          <li className="flex items-center gap-2">
            <span className="size-4 rounded border border-dashed border-sand-deep bg-sand/40" aria-hidden="true" />
            {t.legendPending}
          </li>
          <li className="flex items-center gap-2">
            <span className="size-4 rounded border border-sand-deep/40 bg-[repeating-linear-gradient(135deg,var(--color-sand)_0_3px,transparent_3px_6px)]" aria-hidden="true" />
            {t.legendClosed}
          </li>
        </ul>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="close-days" className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 sm:p-6">
          <h2 id="close-days" className="text-lg font-extrabold">
            {t.closeDays}
          </h2>
          <p className="text-sm text-muted-foreground">{t.closeHint}</p>
          <CloseDaysForm listingId={listing.id} today={today} />
        </section>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="closed-list" className="flex flex-col gap-3">
            <h2 id="closed-list" className="text-lg font-extrabold">
              {t.closedThisMonth}
            </h2>
            {calendar.blocks.length === 0 ? (
              <p className="text-muted-foreground">{t.noneClosed}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {calendar.blocks.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 ps-4">
                    <span>
                      <span className="font-bold">{days$(b.startDate, b.endDate.slice(0, 10) === b.startDate.slice(0, 10) ? null : b.endDate)}</span>
                      {b.reason && <span className="text-muted-foreground"> · {b.reason}</span>}
                    </span>
                    <ReopenButton listingId={listing.id} blockId={b.id} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="month-bookings" className="flex flex-col gap-3">
            <h2 id="month-bookings" className="text-lg font-extrabold">
              {t.bookingsThisMonth}
            </h2>
            {calendar.bookings.length === 0 ? (
              <p className="text-muted-foreground">{t.noBookings}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {calendar.bookings.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3 ps-4">
                    <span className="font-bold">
                      {b.user.firstName} {b.user.lastName}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {days$(b.startDate, b.endDate)} · {m.booking.guestCount(b.guests)} ·{" "}
                      {b.status === "CONFIRMED" ? t.legendBooked : t.legendPending}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default async function ProviderCalendarPage({ searchParams }: { searchParams: Search }) {
  const m = await getMessages();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={m.calendar.title} description={m.calendar.description} />
      <Suspense fallback={<FormSkeleton />}>
        <CalendarView searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
