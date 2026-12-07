import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { getMessages } from "@/i18n/server";
import { LanguageSwitcher } from "./language-switcher";
import { ReadingMenu } from "./reading-menu";
import { ThemeSwitcher } from "./theme-switcher";

export async function SiteFooter() {
  const m = await getMessages();
  const columns = [
    {
      title: m.footer.explore,
      links: [
        { href: "/destinations", label: m.nav.destinations },
        { href: "/listings?type=STAY", label: m.nav.stays },
        { href: "/listings?type=EXPERIENCE", label: m.nav.experiences },
        { href: "/credits", label: m.footer.photoCredits },
      ],
    },
    {
      title: m.footer.hosting,
      links: [
        { href: "/register?role=PROVIDER", label: m.footer.becomeHost },
        { href: "/provider/dashboard", label: m.nav.hostDashboard },
      ],
    },
    {
      title: m.footer.yourAccount,
      links: [
        { href: "/trips", label: m.nav.trips },
        { href: "/bookings", label: m.nav.bookings },
        { href: "/favorites", label: m.nav.favorites },
      ],
    },
  ];
  return (
    <footer className="mt-auto border-t border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-10 px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex max-w-xs flex-col items-start gap-3">
          <Logo />
          <p className="text-sm leading-relaxed text-muted-foreground">{m.footer.tagline}</p>
          <div className="-ms-3 flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeSwitcher />
            <ReadingMenu />
          </div>
        </div>
        <nav aria-label={m.nav.footer} className="flex flex-wrap gap-12">
          {columns.map((col) => (
            <div key={col.title} className="flex flex-col gap-3 text-sm">
              <p className="font-bold text-ink">{col.title}</p>
              {col.links.map((link) => (
                <Link key={link.href} href={link.href} className="text-muted-foreground hover:text-forest">
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
