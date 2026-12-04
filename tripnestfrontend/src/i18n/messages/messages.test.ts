import { describe, expect, it } from "vitest";
import { messages } from "./index";

/** Every text path with its kind ("string", "function", "array:5"...), so a missing or extra key shows up by name. */
function shape(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) return [`${path}: array:${value.length}`];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, v]) => shape(v, path ? `${path}.${key}` : key));
  }
  return [`${path}: ${typeof value}`];
}

describe("dictionaries", () => {
  it("French and Arabic have exactly the English texts", () => {
    const en = shape(messages.en).sort();
    expect(shape(messages.fr).sort()).toEqual(en);
    expect(shape(messages.ar).sort()).toEqual(en);
  });

  it("has no empty text", () => {
    for (const lang of ["en", "fr", "ar"] as const) {
      expect(shape(messages[lang]).filter((line) => line.endsWith(": string")).length).toBeGreaterThan(100);
      const empty = Object.entries(JSON.parse(JSON.stringify(messages[lang]))).filter(([, v]) => v === "");
      expect(empty).toEqual([]);
    }
  });

  it("plural texts agree on numbers", () => {
    expect(messages.en.booking.nights(1)).toBe("1 night");
    expect(messages.fr.booking.nights(3)).toContain("3");
    expect(messages.ar.host.reviewCount(2)).toBe("تقييمان");
  });
});
