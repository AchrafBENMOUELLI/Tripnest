import type { Messages } from "@/i18n/messages";
import type { Role } from "@/types";

type NavKey = keyof Messages["nav"];
export type NavLink = { href: string; label: NavKey };

/** Labels are keys of messages.nav, so every menu shows them in the page's language. */
export const mainNav: NavLink[] = [
  { href: "/listings?type=STAY", label: "stays" },
  { href: "/listings?type=EXPERIENCE", label: "experiences" },
  { href: "/destinations", label: "destinations" },
  { href: "/trips", label: "trips" },
];

/** The account menu, by role. */
export function accountNav(role: Role): NavLink[] {
  if (role === "PROVIDER") {
    return [
      { href: "/provider/dashboard", label: "hostDashboard" },
      { href: "/provider/listings", label: "myListings" },
      { href: "/provider/bookings", label: "bookingsReceived" },
      { href: "/provider/earnings", label: "earnings" },
      { href: "/messages", label: "messages" },
      { href: "/provider/calendar", label: "calendar" },
      { href: "/provider/reviews", label: "guestReviews" },
      { href: "/trips", label: "myTrips" },
      { href: "/profile", label: "profile" },
    ];
  }
  if (role === "ADMIN") {
    return [
      { href: "/admin/users", label: "users" },
      { href: "/admin/listings", label: "listings" },
      { href: "/admin/reviews", label: "reviews" },
      { href: "/admin/places", label: "places" },
      { href: "/profile", label: "profile" },
    ];
  }
  return [
    { href: "/trips", label: "myTrips" },
    { href: "/bookings", label: "bookings" },
    { href: "/messages", label: "messages" },
    { href: "/favorites", label: "favorites" },
    { href: "/profile", label: "profile" },
  ];
}

/** What the header needs to know about the signed-in user (passed to client components). */
export type HeaderUser = { firstName: string; lastName: string; email: string; role: Role; avatarUrl?: string | null };
