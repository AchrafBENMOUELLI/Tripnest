/** Light, dark, or whatever the device uses (the default). */
export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = "tn_theme";

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

/** The saved choice in a `document.cookie` string; "system" when there is none. */
export function themeFromCookies(cookies: string): Theme {
  const saved = new RegExp(`(?:^|;\\s*)${THEME_COOKIE}=([^;]*)`).exec(cookies)?.[1];
  return isTheme(saved) ? saved : "system";
}

/** What the page shows for a choice: "system" follows the device. */
export function resolveTheme(theme: Theme, deviceIsDark: boolean): "light" | "dark" {
  return theme === "system" ? (deviceIsDark ? "dark" : "light") : theme;
}

/**
 * Runs in <head> before the page is drawn (app/[lang]/layout.tsx), so a dark page never flashes white.
 * The pages are pre-built per language and can't read the cookie on the server; this reads it here.
 * It sets the "dark" class and color-scheme on <html>, follows the device while the choice is
 * "system" (the phone switching to dark at night), and exposes window.tnTheme.apply() for the switcher.
 * Kept to plain ES5 and in step with themeFromCookies / resolveTheme above (theme.test.ts runs it).
 */
export const themeScript = `(function () {
  var query = window.matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    var saved = /(?:^|;\\s*)${THEME_COOKIE}=(light|dark)(?:;|$)/.exec(document.cookie);
    var dark = saved ? saved[1] === "dark" : query.matches;
    var root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
  }
  try {
    apply();
    query.addEventListener("change", apply);
    window.tnTheme = { apply: apply };
  } catch (e) {}
})();`;

/** Saves the choice for a year and redraws the page in it (the switcher, in the browser). */
export function saveTheme(theme: Theme) {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  (window as Window & { tnTheme?: { apply: () => void } }).tnTheme?.apply();
}
