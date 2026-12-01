import Link from "next/link";
import { Logo } from "@/components/brand/logo";

const columns = [
  {
    title: "Explore",
    links: [
      { href: "/destinations", label: "Destinations" },
      { href: "/listings?type=STAY", label: "Stays" },
      { href: "/listings?type=EXPERIENCE", label: "Experiences" },
      { href: "/credits", label: "Photo credits" },
    ],
  },
  {
    title: "Hosting",
    links: [
      { href: "/register?role=PROVIDER", label: "Become a host" },
      { href: "/provider/dashboard", label: "Host dashboard" },
    ],
  },
  {
    title: "Your account",
    links: [
      { href: "/trips", label: "Trips" },
      { href: "/bookings", label: "Bookings" },
      { href: "/favorites", label: "Favorites" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-10 px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex max-w-xs flex-col gap-3">
          <Logo />
          <p className="text-sm leading-relaxed text-muted-foreground">
            Stays, local experiences and whole trips, in one place.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-12">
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
