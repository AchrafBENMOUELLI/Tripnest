import { describe, expect, it, vi } from "vitest";
import { isDefaultReading, readingFromCookies, readingScript, readingToCookie, saveReading } from "./reading";

describe("readingFromCookies / readingToCookie", () => {
  it("reads the saved settings among other cookies", () => {
    expect(readingFromCookies("tn_lang=fr; tn_reading=large.spacing.font; tn_theme=dark")).toEqual({
      text: "large",
      spacing: true,
      font: true,
    });
    expect(readingFromCookies("tn_reading=xlarge")).toEqual({ text: "xlarge", spacing: false, font: false });
    expect(readingFromCookies("tn_reading=spacing")).toEqual({ text: "normal", spacing: true, font: false });
  });

  it("no cookie, an empty one or unknown words: the normal page", () => {
    for (const cookie of ["", "tn_reading=", "tn_reading=huge.blink", "my_tn_reading=large"]) {
      expect(isDefaultReading(readingFromCookies(cookie))).toBe(true);
    }
  });

  it("writes what it reads", () => {
    for (const value of ["large.spacing.font", "xlarge.font", "spacing", ""]) {
      expect(readingToCookie(readingFromCookies(`tn_reading=${value}`))).toBe(value);
    }
  });
});

/** A tiny browser: the <html> element's attributes and the cookies. */
function fakeBrowser(cookie: string) {
  const attrs = new Map<string, string>();
  const root = {
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    removeAttribute: (k: string) => attrs.delete(k),
  };
  const browser = { document: { cookie, documentElement: root }, window: {} as Record<string, unknown>, attrs };
  new Function("window", "document", readingScript)(browser.window, browser.document);
  return browser;
}

describe("readingScript (runs in <head>)", () => {
  it("sets the attributes globals.css reads before the page is drawn", () => {
    const b = fakeBrowser("tn_theme=dark; tn_reading=xlarge.spacing.font");
    expect(Object.fromEntries(b.attrs)).toEqual({ "data-text": "xlarge", "data-spacing": "wide", "data-font": "readable" });
  });

  it("sets nothing for the normal page", () => {
    expect(fakeBrowser("tn_lang=ar").attrs.size).toBe(0);
  });

  it("saving applies at once, and going back to normal removes the cookie and the attributes", () => {
    const b = fakeBrowser("");
    vi.stubGlobal("window", b.window);
    vi.stubGlobal("document", b.document);
    saveReading({ text: "large", spacing: true, font: false });
    expect(b.document.cookie).toMatch(/^tn_reading=large\.spacing; path=\/; max-age=31536000/);
    expect(Object.fromEntries(b.attrs)).toEqual({ "data-text": "large", "data-spacing": "wide" });

    saveReading({ text: "normal", spacing: false, font: false });
    expect(b.document.cookie).toMatch(/^tn_reading=; path=\/; max-age=0/);
    expect(b.attrs.size).toBe(0);
    vi.unstubAllGlobals();
  });
});
