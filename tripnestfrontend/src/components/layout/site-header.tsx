import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { MobileNav } from "./mobile-nav";
import { mainNav } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {mainNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2.5 text-[15px] font-semibold text-ink transition-colors hover:bg-mint hover:text-forest"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/register?role=PROVIDER"
            className="hidden rounded-xl px-3 py-2.5 text-[15px] font-semibold text-ink hover:bg-muted lg:block"
          >
            List your place
          </Link>
          <Link href="/login" className={buttonVariants({ size: "sm", className: "sm:h-11 sm:px-5 sm:text-[15px]" })}>
            Sign in
          </Link>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
