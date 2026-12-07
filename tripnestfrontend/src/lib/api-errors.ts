import type { Messages } from "@/i18n/messages/en";

/**
 * The API writes its error messages in English. This turns the ones people can see
 * into the page's language; an unknown message gives back null, so the caller shows its own fallback.
 */
export function translateApiError(message: string, t: Messages["apiErrors"]): string | null {
  const n = (re: RegExp) => Number(re.exec(message)?.[1]);
  if (/not found$/i.test(message)) return t.notFound;
  if (message.startsWith("You cannot book your own listing")) return t.ownListing;
  if (message.startsWith("This listing allows at most")) return t.maxGuests(n(/at most (\d+)/));
  if (message.startsWith("These dates are not available")) return t.notAvailable;
  if (message.startsWith("The host has closed this date")) return t.hostClosed;
  if (/place\(s\) left/.test(message)) return t.placesLeft(n(/Only (\d+)/));
  if (message.startsWith("Someone booked at the same time")) return t.race;
  if (message.startsWith("This booking can't be paid")) return t.notPayable;
  if (message.startsWith("Booking is already cancelled")) return t.alreadyCancelled;
  if (message.startsWith("You can only review listings")) return t.reviewNotBooked;
  if (message.startsWith("You already reviewed")) return t.reviewDuplicate;
  if (message.startsWith("Too many failed sign-ins")) return t.tooManySignIns(n(/in (\d+) second/));
  return null;
}
