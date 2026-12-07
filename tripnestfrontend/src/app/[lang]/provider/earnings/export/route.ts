import { NextResponse, type NextRequest } from "next/server";
import { isLang } from "@/i18n/config";
import { API_URL } from "@/lib/api";
import { getToken } from "@/lib/session";

/**
 * GET /provider/earnings/export?year=2026: the earnings CSV. The browser can't call the API with the
 * sign-in token (httpOnly cookie), so this route asks for the file and passes it on. The language
 * (from the URL segment proxy.ts adds) picks the column names and the number format.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/[lang]/provider/earnings/export">) {
  const { lang } = await ctx.params;
  const year = request.nextUrl.searchParams.get("year") ?? "";
  const token = await getToken();
  if (!token) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/provider/earnings")}`, request.url));

  const query = new URLSearchParams({ lang: isLang(lang) ? lang : "en" });
  if (/^\d{4}$/.test(year)) query.set("year", year);
  const res = await fetch(`${API_URL}/earnings/export?${query}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 401) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/provider/earnings")}`, request.url));
  if (!res.ok) return new NextResponse(null, { status: res.status });

  return new NextResponse(res.body, {
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "Content-Disposition": res.headers.get("content-disposition") ?? "attachment",
      "Cache-Control": "no-store",
    },
  });
}
