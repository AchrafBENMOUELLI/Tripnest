import type { Metadata } from "next";
import Link from "next/link";
import { CompassIcon } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

/** Shown for unknown URLs and whenever a page calls notFound() (unknown listing, trip, destination...). */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="flex max-w-md flex-col items-center gap-5 text-center">
          <span className="flex size-16 items-center justify-center rounded-3xl bg-mint text-forest">
            <CompassIcon className="size-8" aria-hidden="true" />
          </span>
          <p className="text-sm font-bold tracking-wide text-forest uppercase">Error 404</p>
          <h1 className="font-display text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">
            This path leads <em className="text-forest">nowhere.</em>
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            The page may have moved, or the listing may no longer be available.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/" className={buttonVariants({ size: "lg" })}>
              Back to home
            </Link>
            <Link href="/listings" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Search stays and experiences
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
