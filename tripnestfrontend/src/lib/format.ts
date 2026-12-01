/**
 * Prices always come with their country's currency, never a hard-coded one.
 * formatPrice("220", "TND") -> "TND 220"; formatPrice("89.5", "EUR") -> "€89.50"
 */
export function formatPrice(amount: string | number, currency: string, locale = "en") {
  const value = Number(amount);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** "per night" for stays, "per person" for experiences. */
export function priceUnit(type: "STAY" | "EXPERIENCE") {
  return type === "STAY" ? "night" : "person";
}
