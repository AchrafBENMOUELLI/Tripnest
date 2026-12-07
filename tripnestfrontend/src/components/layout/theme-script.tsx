"use client";

import { themeScript } from "@/lib/theme";

/**
 * Light or dark before the first paint (lib/theme.ts). The script runs from the server's HTML;
 * when React draws it again in the browser (switching language, for example) it is an inert
 * text block, since React refuses to create scripts there and warns about them.
 */
export function ThemeScript() {
  return (
    <script
      type={typeof window === "undefined" ? undefined : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: themeScript }}
    />
  );
}
