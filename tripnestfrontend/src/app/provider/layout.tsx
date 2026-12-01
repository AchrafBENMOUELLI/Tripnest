import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { HeaderActions } from "@/components/layout/site-header";
import { ProviderNav } from "@/components/provider/provider-nav";
import { Skeleton } from "@/components/ui/skeleton";

/** The host workspace: a quieter, tool-like shell (sidebar + content) around the same brand. */
export default function ProviderLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="rounded-full bg-sand px-2.5 py-1 text-xs font-bold text-ink">Hosting</span>
          </div>
          <Suspense fallback={<Skeleton className="h-11 w-28 rounded-full" />}>
            <HeaderActions />
          </Suspense>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-start gap-6 px-4 pt-6 pb-20 sm:px-6 lg:grid-cols-[220px_1fr] lg:gap-10 lg:px-8 lg:pt-10">
        <aside className="min-w-0 lg:sticky lg:top-26">
          <Suspense>
            <ProviderNav />
          </Suspense>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
