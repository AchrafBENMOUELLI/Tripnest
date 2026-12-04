import type { Metadata } from "next";
import Link from "next/link";
import { CompassIcon } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { buttonVariants } from "@/components/ui/button";
import { getMessages } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).notFound.title };
}

/** Shown for unknown URLs and whenever a page calls notFound() (unknown listing, trip, destination...). */
export default async function NotFound() {
  const m = await getMessages();
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="flex max-w-md flex-col items-center gap-5 text-center">
          <span className="flex size-16 items-center justify-center rounded-3xl bg-mint text-forest">
            <CompassIcon className="size-8" aria-hidden="true" />
          </span>
          <p className="text-sm font-bold tracking-wide text-forest uppercase">{m.notFound.code}</p>
          <h1 className="font-display text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">
            {m.notFound.headingStart} <em className="text-forest">{m.notFound.headingEnd}</em>
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            {m.notFound.text}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/" className={buttonVariants({ size: "lg" })}>
              {m.common.backToHome}
            </Link>
            <Link href="/listings" className={buttonVariants({ variant: "outline", size: "lg" })}>
              {m.notFound.browse}
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
