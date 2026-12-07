import { describe, expect, it, vi } from "vitest";
import { resolveTheme, saveTheme, themeFromCookies, themeScript } from "./theme";

describe("themeFromCookies", () => {
  it("reads the saved choice among other cookies", () => {
    expect(themeFromCookies("tn_lang=fr; tn_theme=dark")).toBe("dark");
    expect(themeFromCookies("tn_theme=light;tn_lang=ar")).toBe("light");
    expect(themeFromCookies("tn_theme=system")).toBe("system");
  });

  it("falls back to the device for no choice or a wrong one", () => {
    expect(themeFromCookies("")).toBe("system");
    expect(themeFromCookies("tn_theme=purple")).toBe("system");
    expect(themeFromCookies("my_tn_theme=dark")).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("follows the device only for 'system'", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

/** A tiny browser: the <html> element, cookies and the device's dark setting. */
function fakeBrowser(cookie: string, deviceIsDark: boolean) {
  const classes = new Set<string>();
  const listeners: (() => void)[] = [];
  const query = { matches: deviceIsDark, addEventListener: (_: string, fn: () => void) => listeners.push(fn) };
  const root = {
    classList: { toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)) },
    style: { colorScheme: "" },
  };
  const browser = {
    document: { cookie, documentElement: root },
    window: { matchMedia: () => query } as Record<string, unknown>,
    isDark: () => classes.has("dark"),
    colorScheme: () => root.style.colorScheme,
    deviceTurns: (dark: boolean) => {
      query.matches = dark;
      listeners.forEach((fn) => fn());
    },
  };
  new Function("window", "document", themeScript)(browser.window, browser.document);
  return browser;
}

describe("themeScript (runs in <head>)", () => {
  it.each([
    ["tn_theme=dark", false, true],
    ["tn_theme=light", true, false],
    ["tn_lang=fr", true, true],
    ["tn_theme=system", false, false],
  ])("cookie %s, device dark %s: dark page %s", (cookie, deviceIsDark, dark) => {
    const b = fakeBrowser(cookie, deviceIsDark);
    expect(b.isDark()).toBe(dark);
    expect(b.colorScheme()).toBe(dark ? "dark" : "light");
  });

  it("follows the device switching while the choice is 'same as my device', not otherwise", () => {
    const system = fakeBrowser("", false);
    system.deviceTurns(true);
    expect(system.isDark()).toBe(true);
    const light = fakeBrowser("tn_theme=light", false);
    light.deviceTurns(true);
    expect(light.isDark()).toBe(false);
  });

  it("lets the switcher redraw the page after saving a choice", () => {
    const b = fakeBrowser("", false);
    vi.stubGlobal("window", b.window);
    vi.stubGlobal("document", b.document);
    saveTheme("dark");
    expect(b.document.cookie).toMatch(/^tn_theme=dark; path=\/; max-age=31536000/);
    expect(b.isDark()).toBe(true);
    vi.unstubAllGlobals();
  });
});
