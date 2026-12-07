"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCheckIcon,
  MailIcon,
  CalendarDaysIcon,
  ExternalLinkIcon,
  HouseIcon,
  LayoutDashboardIcon,
  MapPinIcon,
  MessageSquareQuoteIcon,
  StarIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import { useMessages } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import { cn } from "@/lib/utils";

// Icons are components, so the lists live here (a server layout can't pass them to a client component).
const navs = {
  provider: {
    label: "hosting",
    items: [
      { href: "/provider/dashboard", label: "dashboard", icon: LayoutDashboardIcon },
      { href: "/provider/listings", label: "listings", icon: HouseIcon },
      { href: "/provider/bookings", label: "bookings", icon: CalendarCheckIcon },
      { href: "/provider/earnings", label: "earnings", icon: WalletIcon },
      { href: "/messages", label: "messages", icon: MailIcon },
      { href: "/provider/calendar", label: "calendar", icon: CalendarDaysIcon },
      { href: "/provider/reviews", label: "guestReviews", icon: MessageSquareQuoteIcon },
    ],
  },
  admin: {
    label: "admin",
    items: [
      { href: "/admin/users", label: "users", icon: UsersIcon },
      { href: "/admin/listings", label: "listings", icon: HouseIcon },
      { href: "/admin/reviews", label: "reviews", icon: StarIcon },
      { href: "/admin/places", label: "places", icon: MapPinIcon },
    ],
  },
} satisfies Record<string, { label: keyof Messages["common"]; items: { href: string; label: keyof Messages["nav"]; icon: unknown }[] }>;

/** Workspace navigation (host or admin): sidebar on desktop, a scrollable row of tabs on phones. */
export function WorkspaceNav({ variant }: { variant: keyof typeof navs }) {
  const pathname = usePathname();
  const m = useMessages();
  const { label, items } = navs[variant];
  return (
    <nav aria-label={m.common[label]} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex gap-1 lg:flex-col">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-xl px-4 text-[0.9375rem] font-semibold transition-colors",
                  active ? "bg-mint text-forest" : "text-muted-foreground hover:bg-muted hover:text-ink",
                )}
              >
                <Icon className="size-[18px]" aria-hidden="true" />
                {m.nav[label]}
              </Link>
            </li>
          );
        })}
        <li className="shrink-0 lg:mt-4 lg:border-t lg:border-border lg:pt-4">
          <Link
            href="/"
            className="flex h-11 items-center gap-3 rounded-xl px-4 text-[0.9375rem] font-semibold text-muted-foreground hover:bg-muted hover:text-ink"
          >
            <ExternalLinkIcon className="size-[18px]" aria-hidden="true" />
            {m.common.viewSite}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
