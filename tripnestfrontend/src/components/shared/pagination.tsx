import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { pageList } from "@/lib/paginate";
import { cn } from "@/lib/utils";

type PaginationProps = {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  /** Link for a page number, keeping the page's other filters. */
  hrefFor: (page: number) => string;
  /** What is being counted, e.g. "listings". */
  noun?: string;
  className?: string;
};

const cell = "flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-[15px] font-semibold transition-colors";

/** Numbered pages with previous / next. Renders nothing when everything fits on one page. */
export function Pagination({ page, pageCount, total, pageSize, hrefFor, noun = "results", className }: PaginationProps) {
  if (pageCount <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav aria-label="Pages" className={cn("flex flex-col items-center gap-3", className)}>
      <ul className="flex flex-wrap items-center justify-center gap-1">
        <li>
          {page > 1 ? (
            <Link href={hrefFor(page - 1)} className={cn(cell, "gap-1 hover:bg-muted")} rel="prev">
              <ChevronLeftIcon className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Previous</span>
              <span className="sr-only sm:hidden">Previous page</span>
            </Link>
          ) : (
            <span className={cn(cell, "gap-1 text-muted-foreground/50")} aria-hidden="true">
              <ChevronLeftIcon className="size-4" />
              <span className="hidden sm:inline">Previous</span>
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
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
                className={cn(cell, p === page ? "bg-forest text-white" : "hover:bg-muted")}
              >
                {p}
              </Link>
            </li>
          ),
        )}
        <li>
          {page < pageCount ? (
            <Link href={hrefFor(page + 1)} className={cn(cell, "gap-1 hover:bg-muted")} rel="next">
              <span className="hidden sm:inline">Next</span>
              <span className="sr-only sm:hidden">Next page</span>
              <ChevronRightIcon className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span className={cn(cell, "gap-1 text-muted-foreground/50")} aria-hidden="true">
              <span className="hidden sm:inline">Next</span>
              <ChevronRightIcon className="size-4" />
            </span>
          )}
        </li>
      </ul>
      <p className="text-sm text-muted-foreground">
        Showing {from}–{to} of {total} {noun}
      </p>
    </nav>
  );
}
