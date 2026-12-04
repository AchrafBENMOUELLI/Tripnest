import "server-only";
import { cookies } from "next/headers";
import { asLang, LANG_COOKIE, localeOf } from "./config";
import { messages } from "./messages";

/** Texts for Server Actions' messages (root params aren't available there, the cookie is). */
export async function actionMessages() {
  const l = asLang((await cookies()).get(LANG_COOKIE)?.value);
  return { ...messages[l], lang: l, locale: localeOf(l) };
}

export type ActionMessages = Awaited<ReturnType<typeof actionMessages>>;
