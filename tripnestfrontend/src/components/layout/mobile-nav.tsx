"use client";

import Link from "next/link";
import { LogOutIcon, MenuIcon } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { accountNav, mainNav, type HeaderUser } from "./nav-links";
import { initials } from "./user-menu";

const linkClass = "rounded-xl px-3 py-3 text-base font-semibold hover:bg-muted";

export function MobileNav({ user }: { user: HeaderUser | null }) {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" />}>
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side="right" className="w-[85vw] max-w-sm overflow-y-auto p-6">
        <SheetTitle className="text-lg font-bold">Menu</SheetTitle>

        {user && (
          <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-3">
            <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-forest font-bold text-white">
              {initials(user)}
            </span>
            <div className="min-w-0">
              <p className="font-bold">
                {user.firstName} {user.lastName}
              </p>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>
        )}

        <nav aria-label="Mobile" className="flex flex-col gap-1">
          {mainNav.map((item) => (
            <SheetClose key={item.href} nativeButton={false} render={<Link href={item.href} className={linkClass} />}>
              {item.label}
            </SheetClose>
          ))}
        </nav>

        {user ? (
          <>
            <Separator />
            <nav aria-label="Account" className="flex flex-col gap-1">
              {accountNav(user.role).map((item) => (
                <SheetClose key={item.href} nativeButton={false} render={<Link href={item.href} className={linkClass} />}>
                  {item.label}
                </SheetClose>
              ))}
            </nav>
            <Button variant="outline" size="lg" className="mt-auto" onClick={() => logout()}>
              <LogOutIcon data-icon="inline-start" aria-hidden="true" />
              Sign out
            </Button>
          </>
        ) : (
          <div className="mt-auto flex flex-col gap-2">
            <Link href="/register?role=PROVIDER" className={buttonVariants({ variant: "outline", size: "lg" })}>
              List your place
            </Link>
            <Link href="/login" className={buttonVariants({ size: "lg" })}>
              Sign in
            </Link>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
