import { describe, expect, it } from "vitest";
import { ar } from "@/i18n/messages/ar";
import { en } from "@/i18n/messages/en";
import { fr } from "@/i18n/messages/fr";
import { translateApiError } from "./api-errors";

describe("translateApiError", () => {
  it("translates the API's booking messages", () => {
    expect(translateApiError("These dates are not available", fr.apiErrors)).toBe(fr.apiErrors.notAvailable);
    expect(translateApiError("The host has closed this date", ar.apiErrors)).toBe(ar.apiErrors.hostClosed);
    expect(translateApiError("Listing not found", en.apiErrors)).toBe(en.apiErrors.notFound);
    expect(translateApiError("You cannot book your own listing", en.apiErrors)).toBe(en.apiErrors.ownListing);
    expect(translateApiError("Someone booked at the same time, please try again", en.apiErrors)).toBe(en.apiErrors.race);
    expect(translateApiError("This booking can't be paid (CANCELLED, REFUNDED)", en.apiErrors)).toBe(en.apiErrors.notPayable);
    expect(translateApiError("Booking is already cancelled", en.apiErrors)).toBe(en.apiErrors.alreadyCancelled);
  });

  it("keeps the numbers from the message", () => {
    expect(translateApiError("This listing allows at most 4 guests", fr.apiErrors)).toBe("Cette annonce accepte au maximum 4 voyageurs.");
    expect(translateApiError("Only 2 place(s) left on this date", en.apiErrors)).toBe("Only 2 places left on this date.");
    expect(translateApiError("Only 0 place(s) left on this date", en.apiErrors)).toBe("No places left on this date.");
  });

  it("translates review messages", () => {
    expect(translateApiError("You can only review listings you have booked", en.apiErrors)).toBe(en.apiErrors.reviewNotBooked);
    expect(translateApiError("You already reviewed this listing", ar.apiErrors)).toBe(ar.apiErrors.reviewDuplicate);
  });

  it("tells how long to wait after too many failed sign-ins", () => {
    const api = "Too many failed sign-ins. Try again in 42 seconds.";
    expect(translateApiError(api, en.apiErrors)).toBe("Too many failed sign-ins. Try again in 42 seconds, or reset your password.");
    expect(translateApiError(api, fr.apiErrors)).toContain("42 secondes");
    expect(translateApiError("Too many failed sign-ins. Try again in 1 seconds.", en.apiErrors)).toContain("in 1 second,");
  });

  it("returns null for a message it doesn't know", () => {
    expect(translateApiError("Something else", en.apiErrors)).toBeNull();
  });
});
