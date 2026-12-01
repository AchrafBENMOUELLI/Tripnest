"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheckIcon, ExternalLinkIcon, HouseIcon, LayoutDashboardIcon, MapPinIcon, StarIcon, UsersIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Icons are components, so the lists live here (a server layout can't pass them to a client component).
const navs = {
  provider: {
    label: "Hosting",
    items: [
      { href: "/provider/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
      { href: "/provider/listings", label: "Listings", icon: HouseIcon },
      { href: "/provider/bookings", label: "Bookings", icon: CalendarCheckIcon },
    ],
  },
  admin: {
    label: "Admin",
    items: [
      { href: "/admin/users", label: "Users", icon: UsersIcon },
      { href: "/admin/listings", label: "Listings", icon: HouseIcon },
      { href: "/admin/reviews", label: "Reviews", icon: StarIcon },
      { href: "/admin/places", label: "Countries & places", icon: MapPinIcon },
    ],
  },
};

/** Workspace navigation (host or admin): sidebar on desktop, a scrollable row of tabs on phones. */
export function WorkspaceNav({ variant }: { variant: keyof typeof navs }) {
  const pathname = usePathname();
  const { label, items } = navs[variant];
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:px-0">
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
