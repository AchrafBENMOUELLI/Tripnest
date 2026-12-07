/**
 * Reading settings (the header's accessibility menu): bigger text, wider spacing, an easy-to-read font.
 * Saved in one cookie like the theme ("large.spacing.font", default: nothing), and applied by
 * readingScript before the page is drawn, as data attributes on <html> that globals.css reads:
 *   data-text="large" | "xlarge"   the root font size: everything in rem grows with it
 *   data-spacing="wide"            WCAG 1.4.12 text spacing (lines, letters, words)
 *   data-font="readable"           Atkinson Hyperlegible (Latin pages; Arabic keeps its font)
 */
export const TEXT_SIZES = ["normal", "large", "xlarge"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export interface Reading {
  text: TextSize;
  spacing: boolean;
  font: boolean;
}
export const READING_COOKIE = "tn_reading";
export const DEFAULT_READING: Reading = { text: "normal", spacing: false, font: false };

/** The saved settings in a `document.cookie` string; unknown words are ignored. */
export function readingFromCookies(cookies: string): Reading {
  const saved = new RegExp(`(?:^|;\\s*)${READING_COOKIE}=([^;]*)`).exec(cookies)?.[1] ?? "";
  const words = saved.split(".");
  return {
    text: words.includes("xlarge") ? "xlarge" : words.includes("large") ? "large" : "normal",
    spacing: words.includes("spacing"),
    font: words.includes("font"),
  };
}

/** "large.spacing.font"; "" for the defaults. */
export function readingToCookie(r: Reading) {
  return [r.text === "normal" ? "" : r.text, r.spacing ? "spacing" : "", r.font ? "font" : ""].filter(Boolean).join(".");
}

export function isDefaultReading(r: Reading) {
  return readingToCookie(r) === "";
}

/**
 * Runs in <head> before the page is drawn (components/layout/theme-script.tsx), like themeScript.
 * Plain ES5, in step with readingFromCookies above (reading.test.ts runs it).
 */
export const readingScript = `(function () {
  function apply() {
    var saved = /(?:^|;\\s*)${READING_COOKIE}=([^;]*)/.exec(document.cookie);
    var words = saved ? saved[1].split(".") : [];
    var has = function (w) { return words.indexOf(w) !== -1; };
    var root = document.documentElement;
    var text = has("xlarge") ? "xlarge" : has("large") ? "large" : null;
    if (text) root.setAttribute("data-text", text); else root.removeAttribute("data-text");
    if (has("spacing")) root.setAttribute("data-spacing", "wide"); else root.removeAttribute("data-spacing");
    if (has("font")) root.setAttribute("data-font", "readable"); else root.removeAttribute("data-font");
  }
  try {
    apply();
    window.tnReading = { apply: apply };
  } catch (e) {}
})();`;

/** Saves the settings for a year (or forgets them when back to normal) and applies them at once. */
export function saveReading(r: Reading) {
  const value = readingToCookie(r);
  document.cookie = value
    ? `${READING_COOKIE}=${value}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    : `${READING_COOKIE}=; path=/; max-age=0; samesite=lax`;
  (window as Window & { tnReading?: { apply: () => void } }).tnReading?.apply();
}
