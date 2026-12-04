import { describe, expect, it } from "vitest";
import { asLang, dirOf, isLang, langFromHeader, localeOf } from "./config";

describe("language config", () => {
  it("picks the best language the browser asks for", () => {
    expect(langFromHeader("fr-FR,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(langFromHeader("de-DE,ar;q=0.7,en;q=0.5")).toBe("ar");
    expect(langFromHeader("en;q=0.2,fr;q=0.6")).toBe("fr");
  });

  it("falls back to English", () => {
    expect(langFromHeader(null)).toBe("en");
    expect(langFromHeader("de,es;q=0.8")).toBe("en");
    expect(langFromHeader("fr;q=0")).toBe("en");
  });

  it("accepts only the site's languages", () => {
    expect(isLang("ar")).toBe(true);
    expect(isLang("de")).toBe(false);
    expect(asLang("de")).toBe("en");
    expect(asLang(undefined)).toBe("en");
  });

  it("writes Arabic right to left, with Western digits", () => {
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("fr")).toBe("ltr");
    expect(new Intl.NumberFormat(localeOf("ar")).format(1500)).toMatch(/1.?500/);
  });
});
