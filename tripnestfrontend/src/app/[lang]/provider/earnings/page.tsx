import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { DownloadIcon } from "lucide-react";
import { PageHeader } from "@/components/workspace/page-header";
import { EarningsChart, type EarningsBar } from "@/components/provider/earnings-chart";
import { buttonVariants } from "@/components/ui/button";
import { StatsSkeleton } from "@/components/shared/skeletons";
import { getMessages } from "@/i18n/server";
import { chartScale } from "@/lib/chart-scale";
import { formatPrice } from "@/lib/format";
import { pageApi } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { CurrencyEarnings, Earnings } from "@/types";

type Search = Promise<{ year?: string }>;
type M = Awaited<ReturnType<typeof getMessages>>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).earnings.title };
}

function Tile({ label, value, strong = false }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-border bg-card p-5">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <p className={cn("font-extrabold tracking-[-0.02em] tabular-nums [overflow-wrap:anywhere]", strong ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl")}>{value}</p>
    </div>
  );
}

const cell = "px-2 py-2.5 text-end tabular-nums first:ps-3 last:pe-3 sm:px-4";
const head = "px-2 py-2.5 text-end text-sm font-semibold text-muted-foreground first:ps-3 last:pe-3 sm:px-4";

function CurrencyBlock({ data, year, m, single }: { data: CurrencyEarnings; year: number; m: M; single: boolean }) {
  const t = m.earnings;
  const money = (n: number) => formatPrice(n, data.currency, m.locale);
  const monthName = (i: number, month: "long" | "short" | "narrow", withYear = false) =>
    new Intl.DateTimeFormat(m.locale, { month, ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }).format(Date.UTC(year, i, 1));

  const scale = chartScale(data.months.map((mo) => mo.kept));
  const axis = new Intl.NumberFormat(m.locale, { notation: scale.top >= 10_000 ? "compact" : "standard", maximumFractionDigits: 2 });
  const bars: EarningsBar[] = data.months.map((mo, i) => ({
    short: monthName(i, "short"),
    narrow: monthName(i, "narrow"),
    long: monthName(i, "long", true),
    value: mo.kept,
    paid: money(mo.paid),
    refunded: money(mo.refunded),
    kept: money(mo.kept),
  }));
  const months = data.months.filter((mo) => mo.paid || mo.refunded);

  return (
    <section aria-label={t.inCurrency(data.currency)} className="flex flex-col gap-5">
      {!single && <h2 className="text-2xl font-extrabold">{t.inCurrency(data.currency)}</h2>}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile label={t.kept} value={money(data.total.kept)} strong />
        <Tile label={t.paid} value={money(data.total.paid)} />
        <Tile label={t.refunded} value={money(data.total.refunded)} />
        <Tile label={t.bookings} value={t.paidBookings(data.total.bookings)} />
      </div>

      <EarningsChart
        caption={t.chart(data.currency, year)}
        bars={bars}
        bottom={scale.bottom}
        top={scale.top}
        ticks={scale.ticks.map((v) => ({ value: v, label: axis.format(v) }))}
        labels={{ paid: t.paid, refunded: t.refunded, kept: t.kept }}
      />

      <div className="grid gap-5 2xl:grid-cols-2">
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-[0.8125rem] sm:text-sm">
            <caption className="px-4 pt-4 text-start text-base font-bold">{t.byMonth}</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className={cn(head, "text-start")}>{t.month}</th>
                <th scope="col" className={head}>{t.paid}</th>
                <th scope="col" className={head}>{t.refunded}</th>
                <th scope="col" className={head}>{t.kept}</th>
              </tr>
            </thead>
            <tbody>
              {months.map((mo) => (
                <tr key={mo.month} className="border-b border-border last:border-0">
                  <th scope="row" className="ps-3 pe-2 py-2.5 text-start font-semibold sm:px-4">{monthName(mo.month - 1, "long")}</th>
                  <td className={cell}>{money(mo.paid)}</td>
                  <td className={cell}>{mo.refunded ? `−${money(mo.refunded)}` : money(0)}</td>
                  <td className={cn(cell, "font-semibold")}>{money(mo.kept)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border">
                <th scope="row" className="ps-3 pe-2 py-2.5 text-start font-bold sm:px-4">{t.total}</th>
                <td className={cell}>{money(data.total.paid)}</td>
                <td className={cell}>{data.total.refunded ? `−${money(data.total.refunded)}` : money(0)}</td>
                <td className={cn(cell, "font-bold")}>{money(data.total.kept)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[34rem] text-sm">
            <caption className="px-4 pt-4 text-start text-base font-bold">{t.byListing}</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className={cn(head, "text-start")}>{t.listing}</th>
                <th scope="col" className={head}>{t.bookings}</th>
                <th scope="col" className={head}>{t.paid}</th>
                <th scope="col" className={head}>{t.refunded}</th>
                <th scope="col" className={head}>{t.kept}</th>
              </tr>
            </thead>
            <tbody>
              {data.listings.map((l) => (
                <tr key={l.id} className="border-b border-border last:border-0">
                  <th scope="row" className="max-w-56 truncate ps-3 pe-2 py-2.5 text-start font-semibold sm:px-4">
                    <Link href={`/provider/listings/${l.id}/edit`} className="hover:underline" title={l.title}>
                      {l.title}
                    </Link>
                  </th>
                  <td className={cell}>{l.bookings}</td>
                  <td className={cell}>{money(l.paid)}</td>
                  <td className={cell}>{l.refunded ? `−${money(l.refunded)}` : money(0)}</td>
                  <td className={cn(cell, "font-semibold")}>{money(l.kept)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

async function EarningsView({ searchParams }: { searchParams: Search }) {
  const [{ year: asked }, m] = await Promise.all([searchParams, getMessages()]);
  const query = asked && /^\d{4}$/.test(asked) ? `?year=${asked}` : "";
  const data = await pageApi<Earnings>(`/earnings${query}`, `/provider/earnings${query}`);
  const t = m.earnings;

  if (data.years.length === 0) {
    return <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">{t.nothingYet}</p>;
  }
  const years = [...new Set([...data.years, data.year])].sort((a, b) => b - a);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label={t.years}>
          <ul className="flex flex-wrap gap-2">
            {years.map((y) => (
              <li key={y}>
                <Link
                  href={`/provider/earnings?year=${y}`}
                  aria-current={y === data.year ? "page" : undefined}
                  className={cn(
                    "inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold tabular-nums",
                    y === data.year ? "border-transparent bg-brand text-on-brand" : "border-border bg-card hover:border-forest",
                  )}
                >
                  {y}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {data.currencies.length > 0 && (
          <div className="flex flex-col items-start gap-1 sm:items-end">
            {/* A file, not a page: a plain link, so the browser downloads it */}
            <a href={`/provider/earnings/export?year=${data.year}`} download className={buttonVariants({ variant: "outline" })}>
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
              {t.download}
            </a>
            <p className="max-w-sm text-xs text-muted-foreground sm:text-end">{t.downloadNote}</p>
          </div>
        )}
      </div>

      {data.currencies.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-muted-foreground">{t.nothingIn(data.year)}</p>
      ) : (
        data.currencies.map((c) => (
          <CurrencyBlock key={c.currency} data={c} year={data.year} m={m} single={data.currencies.length === 1} />
        ))
      )}
    </div>
  );
}

export default async function ProviderEarningsPage({ searchParams }: { searchParams: Search }) {
  const t = (await getMessages()).earnings;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t.title} description={t.intro} />
      <Suspense
        fallback={
          <div role="status" aria-label={t.loading} className="flex flex-col gap-5">
            <StatsSkeleton />
            <div className="skeleton h-72 rounded-2xl" />
          </div>
        }
      >
        <EarningsView searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
