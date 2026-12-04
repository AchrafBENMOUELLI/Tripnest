import { lang } from "next/root-params";
import { asLang, localeOf, type Lang } from "./config";
import { messages, type Messages } from "./messages";

/** The page's language, in any Server Component (from the [lang] root segment). */
export async function getLang(): Promise<Lang> {
  return asLang(await lang());
}

/** The page's texts, in any Server Component. */
export async function getMessages(): Promise<Messages & { lang: Lang; locale: string }> {
  const l = await getLang();
  return { ...messages[l], lang: l, locale: localeOf(l) };
}
