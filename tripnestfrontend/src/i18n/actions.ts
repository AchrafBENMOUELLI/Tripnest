"use server";

import { cookies } from "next/headers";
import { isLang, LANG_COOKIE } from "./config";

/** The language switcher: remembered for a year. Setting a cookie refreshes the page in the new language. */
export async function setLanguage(lang: string) {
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

