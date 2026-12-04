import { describe, expect, it } from "vitest";
import { daysBetween, formatDays, formatWeekday, nightsBetween, timeAgo } from "./dates";

// Intl uses non-breaking spaces (so "TND 220" never wraps): compare with plain spaces.
const plain = (text: string) => text.replace(/\s/g, " ");

describe("dates", () => {
  it("formats one day or a range, in UTC (no day shift by time zone)", () => {
    expect(plain(formatDays("2027-04-10T00:00:00.000Z"))).toBe("Apr 10, 2027");
    expect(plain(formatDays("2027-04-10T00:00:00.000Z", "2027-04-13T00:00:00.000Z"))).toBe("Apr 10 – 13, 2027");
  });

  it("counts nights between check-in and check-out", () => {
    expect(nightsBetween("2027-04-10", "2027-04-13")).toBe(3);
  });

  it("lists every day of a trip, first and last included", () => {
    expect(daysBetween("2027-04-10T00:00:00.000Z", "2027-04-12T00:00:00.000Z")).toEqual(["2027-04-10", "2027-04-11", "2027-04-12"]);
  });

  it("names the weekday", () => {
    expect(formatWeekday("2027-04-10")).toBe("Sat, Apr 10");
  });
});

describe("timeAgo", () => {
  const now = Date.parse("2027-04-10T12:00:00Z");
  const ago = (seconds: number) => new Date(now - seconds * 1000).toISOString();

  it("says now under a minute", () => expect(timeAgo(ago(20), "en", now)).toBe("now"));
  it("counts minutes and hours", () => {
    expect(timeAgo(ago(5 * 60), "en", now)).toBe("5 minutes ago");
    expect(timeAgo(ago(3 * 3600), "en", now)).toBe("3 hours ago");
  });
  it("says yesterday for one day", () => expect(timeAgo(ago(86_400 + 60), "en", now)).toBe("yesterday"));
  it("speaks French", () => expect(timeAgo(ago(2 * 3600), "fr", now)).toBe("il y a 2 heures"));
});
