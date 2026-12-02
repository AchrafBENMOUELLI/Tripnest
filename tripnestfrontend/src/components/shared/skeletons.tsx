import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Loading placeholders shaped like the real content, so the page doesn't jump when data arrives.
 * The wrapper announces "Loading" once to screen readers; the shapes themselves are hidden.
 */
function Loading({ label = "Loading", className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label={label} className={className}>
      {children}
    </div>
  );
}

/** A page title and its one-line description. */
export function HeaderSkeleton({ action = false }: { action?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-64 max-w-[70vw] rounded-xl" />
        <Skeleton className="h-4 w-80 max-w-[80vw]" />
      </div>
      {action && <Skeleton className="h-11 w-36 rounded-xl" />}
    </div>
  );
}

/** One listing card: square photo, title, place, price. */
export function ListingCardSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="aspect-square rounded-2xl" />
      <div className="flex items-start justify-between gap-3">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-4 w-8" />
      </div>
      <Skeleton className="h-3.5 w-2/5" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  );
}

export function ListingGridSkeleton({ count = 6, className = "sm:grid-cols-2 xl:grid-cols-3" }: { count?: number; className?: string }) {
  return (
    <Loading label="Loading listings" className={cn("grid gap-x-6 gap-y-10", className)}>
      {Array.from({ length: count }, (_, i) => (
        <ListingCardSkeleton key={i} />
      ))}
    </Loading>
  );
}

/** Rows of a list (bookings, listings, users...): thumbnail, two lines, something on the right. */
export function RowsSkeleton({ rows = 4, thumb = "square", label }: { rows?: number; thumb?: "square" | "round" | "date" | "none"; label?: string }) {
  return (
    <Loading label={label} className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-2xl border border-border bg-white p-4">
          {thumb !== "none" && <Skeleton className={cn("size-14 shrink-0", thumb === "round" ? "size-11 rounded-full" : "rounded-xl")} />}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/3 min-w-32" />
            <Skeleton className="h-3.5 w-1/2 min-w-40" />
          </div>
          <Skeleton className="hidden h-8 w-24 rounded-xl sm:block" />
        </div>
      ))}
    </Loading>
  );
}

/** The key numbers at the top of a dashboard. */
export function StatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-5">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-8 w-20 rounded-lg" />
          <Skeleton className="h-3.5 w-28" />
        </div>
      ))}
    </div>
  );
}

/** A form in white sections: a heading, then label + field pairs. */
export function FormSkeleton({ sections = 2, fields = 3 }: { sections?: number; fields?: number }) {
  return (
    <Loading label="Loading form" className="flex flex-col gap-8">
      {Array.from({ length: sections }, (_, s) => (
        <div key={s} className="flex flex-col gap-5 rounded-3xl border border-border bg-white p-5 sm:p-7">
          <Skeleton className="h-5 w-48" />
          {Array.from({ length: fields }, (_, f) => (
            <div key={f} className="flex flex-col gap-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-12 rounded-xl" />
            </div>
          ))}
        </div>
      ))}
    </Loading>
  );
}

/** Wide photo cards (trips). */
export function WideCardsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <Loading label="Loading" className="grid gap-6 sm:grid-cols-2">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="aspect-[16/9] rounded-3xl" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </Loading>
  );
}
