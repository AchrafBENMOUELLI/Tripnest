/** The site's languages. The URL never shows them: proxy.ts rewrites /listings to /fr/listings from a cookie. */
export const LANGS = ["en", "fr", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";
export const LANG_COOKIE = "tn_lang";

export const LANG_NAMES: Record<Lang, string> = { en: "English", fr: "Français", ar: "العربية" };

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

export function asLang(value: unknown): Lang {
  return isLang(value) ? value : DEFAULT_LANG;
}

/** Arabic reads right to left. */
export function dirOf(lang: Lang) {
  return lang === "ar" ? "rtl" : "ltr";
}

/**
 * The locale for dates and numbers. Arabic as written in Tunisia and Morocco, with Western digits
 * (the ones on price tags and booking references).
 */
export function localeOf(lang: Lang) {
  return { en: "en", fr: "fr-FR", ar: "ar-TN-u-nu-latn" }[lang];
}

/** The best language from an Accept-Language header ("fr-FR,fr;q=0.9,en;q=0.8"), or the default. */
export function langFromHeader(header: string | null | undefined): Lang {
  const wanted = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.slice(0, 2).toLowerCase(), q: q === undefined ? 1 : Number(q) };
    })
    .filter((w) => isLang(w.lang) && w.q > 0)
    .sort((a, b) => b.q - a.q);
  return wanted.length > 0 ? (wanted[0].lang as Lang) : DEFAULT_LANG;
}
