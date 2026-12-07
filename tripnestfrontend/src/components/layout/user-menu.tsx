"use client";

import Link from "next/link";
import { LogOutIcon } from "lucide-react";
import { logout } from "@/app/[lang]/(auth)/actions";
import { toast } from "@/components/shared/toaster";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMessages } from "@/i18n/client";
import { accountNav, type HeaderUser } from "./nav-links";

/** Desktop account menu (phones use the slide-out MobileNav). */
export function UserMenu({ user }: { user: HeaderUser }) {
  const m = useMessages();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={m.common.accountMenuFor(user.firstName)}
        className="hidden h-11 items-center gap-2 rounded-full border border-border bg-card py-1 pe-4 ps-1 text-[0.9375rem] font-semibold transition-colors hover:border-forest data-popup-open:border-forest md:flex"
      >
        <UserAvatar user={user} className="size-9 text-sm" />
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
          <DropdownMenuItem key={item.href} render={<Link href={item.href} />} className="rounded-lg px-3 py-2.5 text-[0.9375rem] font-semibold">
            {m.nav[item.label]}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => {
            toast.info(m.toasts.signedOut);
            void logout();
          }} className="rounded-lg px-3 py-2.5 text-[0.9375rem] font-semibold">
          <LogOutIcon aria-hidden="true" />
          {m.common.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
