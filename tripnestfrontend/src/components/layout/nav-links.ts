import type { Role } from "@/types";

export const mainNav = [
  { href: "/listings?type=STAY", label: "Stays" },
  { href: "/listings?type=EXPERIENCE", label: "Experiences" },
  { href: "/destinations", label: "Destinations" },
  { href: "/trips", label: "Trips" },
] as const;

export type NavLink = { href: string; label: string };

/** The account menu, by role. */
export function accountNav(role: Role): NavLink[] {
  if (role === "PROVIDER") {
    return [
      { href: "/provider/dashboard", label: "Host dashboard" },
      { href: "/provider/listings", label: "My listings" },
      { href: "/provider/bookings", label: "Bookings received" },
      { href: "/profile", label: "Profile" },
    ];
  }
  if (role === "ADMIN") {
    return [
      { href: "/admin/users", label: "Users" },
      { href: "/admin/listings", label: "Listings" },
      { href: "/admin/reviews", label: "Reviews" },
      { href: "/admin/places", label: "Countries & places" },
      { href: "/profile", label: "Profile" },
    ];
  }
  return [
    { href: "/trips", label: "My trips" },
    { href: "/bookings", label: "Bookings" },
    { href: "/favorites", label: "Favorites" },
    { href: "/profile", label: "Profile" },
  ];
}

/** What the header needs to know about the signed-in user (passed to client components). */
export type HeaderUser = { firstName: string; lastName: string; email: string; role: Role; avatarUrl?: string | null };
