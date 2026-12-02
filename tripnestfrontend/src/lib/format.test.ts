import { describe, expect, it } from "vitest";
import { formatPrice, priceUnit } from "./format";

// Intl uses non-breaking spaces (so "TND 220" never wraps): compare with plain spaces.
const plain = (text: string) => text.replace(/\s/g, " ");

describe("formatPrice", () => {
  it("shows the country's currency, never a hard-coded one", () => {
    expect(plain(formatPrice("220", "TND"))).toBe("TND 220");
    expect(plain(formatPrice(89.5, "EUR"))).toBe("€89.50");
    expect(plain(formatPrice("400", "MAD"))).toBe("MAD 400");
  });

  it("drops decimals for whole amounts and keeps two otherwise", () => {
    expect(plain(formatPrice("120.00", "TND"))).toBe("TND 120");
    expect(plain(formatPrice("45.5", "TND"))).toBe("TND 45.50");
  });
});

describe("priceUnit", () => {
  it("prices stays per night and experiences per person", () => {
    expect(priceUnit("STAY")).toBe("night");
    expect(priceUnit("EXPERIENCE")).toBe("person");
  });
});
