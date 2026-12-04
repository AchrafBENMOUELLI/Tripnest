import { describe, expect, it } from "vitest";
import { config } from "./proxy";

/** Which paths go through proxy.ts (sign-in redirects and the language rewrite). */
describe("proxy matcher", () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`);

  it.each(["/", "/listings", "/trips/new", "/provider/listings/new", "/bookings", "/listings/12", "/fr/listings"])(
    "runs on the page %s",
    (path) => expect(matcher.test(path)).toBe(true),
  );

  it.each(["/favicon.ico", "/icon.svg", "/_next/static/chunks/app.js", "/api/health", "/photos/riad.webp"])(
    "skips the file %s",
    (path) => expect(matcher.test(path)).toBe(false),
  );
});
