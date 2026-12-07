import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { HeaderActions } from "@/components/layout/site-header";
import { VerifyEmailBanner } from "@/components/layout/verify-email-banner";
import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { WorkspaceNav } from "./workspace-nav";

/** The tool-like shell shared by the host and admin areas: slim header, sidebar, content. */
export async function WorkspaceShell({ variant, children }: { variant: "provider" | "admin"; children: React.ReactNode }) {
  const m = await getMessages();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo />
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-bold max-[26rem]:hidden reading:max-sm:hidden",
                variant === "admin" ? "bg-brand text-on-brand" : "bg-sand text-ink",
              )}
            >
              {variant === "admin" ? m.common.admin : m.common.hosting}
            </span>
          </div>
          <Suspense fallback={<Skeleton className="h-11 w-28 rounded-full" />}>
            <HeaderActions />
          </Suspense>
        </div>
        <Suspense>
          <VerifyEmailBanner />
        </Suspense>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-start gap-6 px-4 pt-6 pb-20 sm:px-6 lg:grid-cols-[220px_1fr] lg:gap-10 lg:px-8 lg:pt-10">
        <aside className="min-w-0 lg:sticky lg:top-26">
          <Suspense>
            <WorkspaceNav variant={variant} />
          </Suspense>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
