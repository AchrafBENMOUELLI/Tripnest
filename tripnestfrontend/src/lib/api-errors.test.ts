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

  it("translates the email confirmation messages, keeping the seconds", () => {
    expect(translateApiError("Confirm your email first: open the link we sent you, or ask for a new one.", ar.apiErrors)).toBe(ar.apiErrors.emailUnconfirmed);
    expect(translateApiError("This confirmation link is invalid or has expired. Ask for a new one.", fr.apiErrors)).toBe(fr.apiErrors.verifyLinkInvalid);
    expect(translateApiError("A link was just sent. You can ask for a new one in 42 seconds.", fr.apiErrors)).toContain("42 secondes");
    expect(translateApiError("Your email is already confirmed.", en.apiErrors)).toBe(en.apiErrors.emailAlreadyConfirmed);
  });

  it("translates the two-step sign-in messages, keeping the minutes", () => {
    expect(translateApiError("That code isn't right. Check the code in your app and try again.", fr.apiErrors)).toBe(fr.apiErrors.codeWrong);
    expect(translateApiError("Too many wrong codes. Wait 15 minutes, then try again.", fr.apiErrors)).toContain("15 minutes");
    expect(translateApiError("This sign-in has expired. Enter your email and password again.", en.apiErrors)).toBe(en.apiErrors.signInExpired);
    expect(translateApiError("Two-step sign-in is already on.", fr.apiErrors)).toBe(fr.apiErrors.twoFactorAlreadyOn);
    expect(translateApiError("Two-step sign-in is not on.", fr.apiErrors)).toBe(fr.apiErrors.twoFactorNotOn);
  });

  it("returns null for a message it doesn't know", () => {
    expect(translateApiError("Something else", en.apiErrors)).toBeNull();
  });
});
