import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n/server";
import { getUnreadMessages } from "@/lib/actions/messages";
import { getCurrentUser } from "@/lib/session";
import { LanguageSwitcher } from "./language-switcher";
import { MessagesLink } from "./messages-link";
import { MobileNav } from "./mobile-nav";
import { mainNav } from "./nav-links";
import { NotificationBell } from "./notification-bell";
import { ReadingMenu } from "./reading-menu";
import { ThemeSwitcher } from "./theme-switcher";
import { UserMenu } from "./user-menu";
import { VerifyEmailBanner } from "./verify-email-banner";

/** Reads the session cookie, so it streams in after the static header (wrap it in Suspense). */
export async function HeaderActions() {
  const [me, m] = await Promise.all([getCurrentUser().catch(() => null), getMessages()]); // API down: signed-out header
  const unreadMessages = me ? ((await getUnreadMessages()) ?? 0) : 0;
  const user = me && { firstName: me.firstName, lastName: me.lastName, email: me.email, role: me.role, avatarUrl: me.avatarUrl };
  return (
    <div className="flex items-center gap-2">
      {/* With bigger text the header is crowded sooner: language and theme move into the menu (MobileNav).
          The reading menu stays, or its open menu would lose its place the moment the header changes. */}
      <LanguageSwitcher className="hidden md:flex reading:max-xl:hidden! reading-xl:max-2xl:hidden!" />
      <ThemeSwitcher className="hidden md:flex reading:max-xl:hidden! reading-xl:max-2xl:hidden!" />
      <ReadingMenu className="hidden md:flex" />
      {user?.role !== "PROVIDER" && user?.role !== "ADMIN" && (
        <Link
          href="/register?role=PROVIDER"
          className="hidden rounded-xl px-3 py-2.5 text-[0.9375rem] font-semibold text-ink hover:bg-muted xl:block reading:max-xl:hidden! reading-xl:max-2xl:hidden!"
        >
          {m.common.listYourPlace}
        </Link>
      )}
      {user ? (
        <>
          <MessagesLink unread={unreadMessages} meId={me.id} />
          <NotificationBell />
          <UserMenu user={user} />
        </>
      ) : (
        <Link href="/login" className={buttonVariants({ size: "sm", className: "sm:h-11 sm:px-5 sm:text-[0.9375rem]" })}>
          {m.common.signIn}
        </Link>
      )}
      <MobileNav user={user} />
    </div>
  );
}

export async function SiteHeader() {
  const m = await getMessages();
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label={m.nav.main} className="hidden items-center gap-1 md:flex reading:max-xl:hidden! reading-xl:max-2xl:hidden!">
          {mainNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2.5 text-[0.9375rem] font-semibold text-ink transition-colors hover:bg-mint hover:text-forest"
            >
              {m.nav[item.label]}
            </Link>
          ))}
        </nav>
        <Suspense fallback={<Skeleton className="h-11 w-28 rounded-full" />}>
          <HeaderActions />
        </Suspense>
      </div>
      <Suspense>
        <VerifyEmailBanner />
      </Suspense>
    </header>
  );
}
