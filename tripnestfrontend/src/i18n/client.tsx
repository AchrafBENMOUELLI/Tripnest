"use client";

import { createContext, useContext } from "react";
import { DEFAULT_LANG, localeOf, type Lang } from "./config";
import { messages } from "./messages";

const LangContext = createContext<Lang>(DEFAULT_LANG);

/** Set once by the root layout: client components read the language from here. */
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext value={lang}>{children}</LangContext>;
}

/** The page's texts, in any Client Component. */
export function useMessages() {
  const lang = useContext(LangContext);
  return { ...messages[lang], lang, locale: localeOf(lang) };
}
