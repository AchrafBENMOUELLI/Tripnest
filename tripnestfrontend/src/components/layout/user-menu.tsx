"use client";

import Link from "next/link";
import { LogOutIcon } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { accountNav, type HeaderUser } from "./nav-links";

export function initials(user: HeaderUser) {
  return `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
}

/** Desktop account menu (phones use the slide-out MobileNav). */
export function UserMenu({ user }: { user: HeaderUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${user.firstName}`}
        className="hidden h-11 items-center gap-2 rounded-full border border-border bg-white py-1 pr-4 pl-1 text-[15px] font-semibold transition-colors hover:border-forest data-popup-open:border-forest md:flex"
      >
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">
          {initials(user)}
        </span>
        {user.firstName}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-2xl p-2">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col px-3 py-2">
            <span className="text-sm font-bold text-ink">
              {user.firstName} {user.lastName}
            </span>
            <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {accountNav(user.role).map((item) => (
          <DropdownMenuItem key={item.href} render={<Link href={item.href} />} className="rounded-lg px-3 py-2.5 text-[15px] font-semibold">
            {item.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => logout()} className="rounded-lg px-3 py-2.5 text-[15px] font-semibold">
          <LogOutIcon aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
