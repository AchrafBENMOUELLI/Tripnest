"use client";

import Link from "next/link";
import { MenuIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { mainNav } from "./nav-links";

export function MobileNav() {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" />}>
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side="right" className="w-[85vw] max-w-sm p-6">
        <SheetTitle className="text-lg font-bold">Menu</SheetTitle>
        <nav aria-label="Mobile" className="flex flex-col gap-1">
          {mainNav.map((item) => (
            <SheetClose
              key={item.href}
              render={<Link href={item.href} className="rounded-xl px-3 py-3 text-base font-semibold hover:bg-muted" />}
            >
              {item.label}
            </SheetClose>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2">
          <Link href="/register?role=PROVIDER" className={buttonVariants({ variant: "outline", size: "lg" })}>
            List your place
          </Link>
          <Link href="/login" className={buttonVariants({ size: "lg" })}>
            Sign in
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
