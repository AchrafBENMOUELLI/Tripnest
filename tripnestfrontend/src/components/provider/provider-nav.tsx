"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheckIcon, ExternalLinkIcon, LayoutDashboardIcon, HouseIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/provider/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/provider/listings", label: "Listings", icon: HouseIcon },
  { href: "/provider/bookings", label: "Bookings", icon: CalendarCheckIcon },
];

/** Sidebar on desktop, a scrollable row of tabs on phones. */
export function ProviderNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Hosting" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex gap-1 lg:flex-col">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-xl px-4 text-[15px] font-semibold transition-colors",
                  active ? "bg-mint text-forest" : "text-muted-foreground hover:bg-muted hover:text-ink",
                )}
              >
                <Icon className="size-[18px]" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
        <li className="shrink-0 lg:mt-4 lg:border-t lg:border-border lg:pt-4">
          <Link
            href="/"
            className="flex h-11 items-center gap-3 rounded-xl px-4 text-[15px] font-semibold text-muted-foreground hover:bg-muted hover:text-ink"
          >
            <ExternalLinkIcon className="size-[18px]" aria-hidden="true" />
            View the site
          </Link>
        </li>
      </ul>
    </nav>
  );
}
