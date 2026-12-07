import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Sans_Arabic, Plus_Jakarta_Sans } from "next/font/google";
import { LANGS, dirOf } from "@/i18n/config";
import { LangProvider } from "@/i18n/client";
import { getLang, getMessages } from "@/i18n/server";
import { Toaster } from "@/components/shared/toaster";
import { themeScript } from "@/lib/theme";
import "../globals.css";

// Interface and body text
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
});

// Display headlines only (class "font-display")
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
});

// Arabic pages: Jakarta and Fraunces have no Arabic letters (globals.css switches to this one).
const arabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
});

/** One static shell per language; proxy.ts picks it from the tn_lang cookie. */
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const m = await getMessages();
  return { title: { default: m.meta.title, template: "%s · TripNest" }, description: m.meta.description };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const lang = await getLang();
  return (
    // suppressHydrationWarning: themeScript adds the "dark" class and color-scheme before React starts.
    <html
      lang={lang}
      dir={dirOf(lang)}
      className={`${jakarta.variable} ${fraunces.variable} ${arabic.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        {/* Light or dark before the first paint: the saved choice, else the device (lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <LangProvider lang={lang}>
          {children}
          <Toaster />
        </LangProvider>
      </body>
    </html>
  );
}
