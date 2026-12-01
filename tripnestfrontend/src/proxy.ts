import { NextResponse, type NextRequest } from "next/server";

/**
 * Early redirects only, from cookies (no API call): the API still checks the token and the
 * role on every request, so this is about sending people to the right page, not security.
 * Cookie names match src/lib/session.ts (this file can't import server-only modules).
 */
const TOKEN_COOKIE = "tn_token";
const ROLE_COOKIE = "tn_role";

const roleOnly: { prefix: string; roles: string[] }[] = [
  { prefix: "/provider", roles: ["PROVIDER", "ADMIN"] },
  { prefix: "/admin", roles: ["ADMIN"] },
];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(TOKEN_COOKIE)?.value;

  if (!token) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  const role = request.cookies.get(ROLE_COOKIE)?.value ?? "";
  const rule = roleOnly.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  if (rule && !rule.roles.includes(role)) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Pages that need an account. Everything else (home, search, listings, sign-in) stays public.
  matcher: [
    "/bookings/:path*",
    "/trips/:path*",
    "/favorites/:path*",
    "/profile/:path*",
    "/provider/:path*",
    "/admin/:path*",
  ],
};
