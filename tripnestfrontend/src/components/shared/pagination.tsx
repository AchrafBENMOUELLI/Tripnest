import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { pageList } from "@/lib/paginate";
import { getMessages } from "@/i18n/server";
import { cn } from "@/lib/utils";

type PaginationProps = {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  /** Link for a page number, keeping the page's other filters. */
  hrefFor: (page: number) => string;
  className?: string;
};

const cell = "flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-[0.9375rem] font-semibold transition-colors";

/** Numbered pages with previous / next. Renders nothing when everything fits on one page. */
export async function Pagination({ page, pageCount, total, pageSize, hrefFor, className }: PaginationProps) {
  if (pageCount <= 1) return null;
  const m = await getMessages();
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav aria-label={m.search.pages} className={cn("flex flex-col items-center gap-3", className)}>
      <ul className="flex flex-wrap items-center justify-center gap-1">
        <li>
          {page > 1 ? (
            <Link href={hrefFor(page - 1)} className={cn(cell, "gap-1 hover:bg-muted")} rel="prev">
              <ChevronLeftIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
              <span className="hidden sm:inline">{m.common.previous}</span>
              <span className="sr-only sm:hidden">{m.search.previousPage}</span>
            </Link>
          ) : (
            <span className={cn(cell, "gap-1 text-muted-foreground/50")} aria-hidden="true">
              <ChevronLeftIcon className="size-4 rtl:rotate-180" />
              <span className="hidden sm:inline">{m.common.previous}</span>
            </span>
          )}
        </li>
        {pageList(page, pageCount).map((p, i) =>
          p === "gap" ? (
            <li key={`gap-${i}`} className={cn(cell, "min-w-6 px-1 text-muted-foreground")} aria-hidden="true">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={hrefFor(p)}
                aria-label={m.search.page(p)}
                aria-current={p === page ? "page" : undefined}
                className={cn(cell, p === page ? "bg-brand text-on-brand" : "hover:bg-muted")}
              >
                {p}
              </Link>
            </li>
          ),
        )}
        <li>
          {page < pageCount ? (
            <Link href={hrefFor(page + 1)} className={cn(cell, "gap-1 hover:bg-muted")} rel="next">
              <span className="hidden sm:inline">{m.common.next}</span>
              <span className="sr-only sm:hidden">{m.search.nextPage}</span>
              <ChevronRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
          ) : (
            <span className={cn(cell, "gap-1 text-muted-foreground/50")} aria-hidden="true">
              <span className="hidden sm:inline">{m.common.next}</span>
              <ChevronRightIcon className="size-4 rtl:rotate-180" />
            </span>
          )}
        </li>
      </ul>
      <p className="text-sm text-muted-foreground">
        {m.search.showing(from, to, total)}
      </p>
    </nav>
  );
}
