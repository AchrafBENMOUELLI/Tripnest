"use server";

import { cookies } from "next/headers";
import { isLang, LANG_COOKIE } from "./config";

/** The language switcher: remembered for a year. The switcher then calls router.refresh() to show the page in it. */
export async function setLanguage(lang: string) {
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

