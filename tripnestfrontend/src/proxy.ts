import { NextResponse, type NextRequest } from "next/server";
import { isLang, LANG_COOKIE, langFromHeader } from "@/i18n/config";

/**
 * 1. Early redirects for pages that need an account, from cookies only (no API call): the API still
 *    checks the token and the role on every request, so this is about sending people to the right page.
 * 2. Languages: /listings is served by app/[lang]/listings, the language coming from the tn_lang cookie
 *    (else the browser's languages). The URL stays the same in every language.
 *    /fr/listings is a shareable link: it switches to French and goes to /listings.
 * Cookie names match src/lib/session.ts (this file can't import server-only modules).
 */
const TOKEN_COOKIE = "tn_token";
const ROLE_COOKIE = "tn_role";

const needsAccount = ["/bookings", "/trips", "/favorites", "/messages", "/profile", "/provider", "/admin"];
const roleOnly: { prefix: string; roles: string[] }[] = [
  { prefix: "/provider", roles: ["PROVIDER", "ADMIN"] },
  { prefix: "/admin", roles: ["ADMIN"] },
];

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const [, first, ...rest] = pathname.split("/");
  if (isLang(first)) {
    const target = new URL(`/${rest.join("/")}${search}`, request.url);
    const response = NextResponse.redirect(target);
    response.cookies.set(LANG_COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return response;
  }

  if (needsAccount.some((prefix) => under(pathname, prefix))) {
    if (!request.cookies.get(TOKEN_COOKIE)?.value) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", pathname + search);
      return NextResponse.redirect(login);
    }
    const role = request.cookies.get(ROLE_COOKIE)?.value ?? "";
    const rule = roleOnly.find((r) => under(pathname, r.prefix));
    if (rule && !rule.roles.includes(role)) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  const cookie = request.cookies.get(LANG_COOKIE)?.value;
  const lang = isLang(cookie) ? cookie : langFromHeader(request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Every page; not Next's own files, nor files with an extension (favicon.ico, images...).
  // Double backslashes: in a plain string "\." and "\w" lose theirs, and the pattern then
  // skipped every path ending in "w" (/trips/new answered 404).
  matcher: ["/((?!_next/|api/|.*\\.\\w+$).*)"],
};
