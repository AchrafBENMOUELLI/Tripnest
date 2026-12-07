"use client";

import Link from "next/link";
import { LogOutIcon, MenuIcon } from "lucide-react";
import { logout } from "@/app/[lang]/(auth)/actions";
import { toast } from "@/components/shared/toaster";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { accountNav, mainNav, type HeaderUser } from "./nav-links";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMessages } from "@/i18n/client";
import { LanguageSwitcher } from "./language-switcher";
import { ReadingMenu } from "./reading-menu";
import { ThemeSwitcher } from "./theme-switcher";

const linkClass = "rounded-xl px-3 py-3 text-base font-semibold hover:bg-muted";

export function MobileNav({ user }: { user: HeaderUser | null }) {
  const m = useMessages();
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden reading:max-xl:inline-flex! reading-xl:max-2xl:inline-flex!" aria-label={m.common.openMenu} />}>
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side={m.lang === "ar" ? "left" : "right"} className="w-[85vw] max-w-sm overflow-y-auto p-6">
        <div className="flex flex-col items-start gap-2">
          <SheetTitle className="pe-10 text-lg font-bold">{m.common.menu}</SheetTitle>
          <div className="-ms-2 flex flex-wrap items-center gap-1 self-stretch">
            <ReadingMenu />
            <ThemeSwitcher />
            <LanguageSwitcher />
          </div>
        </div>

        {user && (
          <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-3">
            <UserAvatar user={user} className="size-11" />
            <div className="min-w-0">
              <p className="font-bold">
                {user.firstName} {user.lastName}
              </p>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>
        )}

        <nav aria-label={m.nav.mobile} className="flex flex-col gap-1">
          {mainNav.map((item) => (
            <SheetClose key={item.href} nativeButton={false} render={<Link href={item.href} className={linkClass} />}>
              {m.nav[item.label]}
            </SheetClose>
          ))}
        </nav>

        {user ? (
          <>
            <Separator />
            <nav aria-label={m.nav.account} className="flex flex-col gap-1">
              {accountNav(user.role).map((item) => (
                <SheetClose key={item.href} nativeButton={false} render={<Link href={item.href} className={linkClass} />}>
                  {m.nav[item.label]}
                </SheetClose>
              ))}
            </nav>
            <Button variant="outline" size="lg" className="mt-auto" onClick={() => {
            toast.info(m.toasts.signedOut);
            void logout();
          }}>
              <LogOutIcon data-icon="inline-start" aria-hidden="true" />
              {m.common.signOut}
            </Button>
          </>
        ) : (
          <div className="mt-auto flex flex-col gap-2">
            <Link href="/register?role=PROVIDER" className={buttonVariants({ variant: "outline", size: "lg" })}>
              {m.common.listYourPlace}
            </Link>
            <Link href="/login" className={buttonVariants({ size: "lg" })}>
              {m.common.signIn}
            </Link>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
