import { describe, expect, it } from "vitest";
import { bookingQuery, listingsHref, readListingFilters } from "./search-params";

describe("readListingFilters", () => {
  it("keeps known filters and ignores the rest", () => {
    expect(readListingFilters({ type: "STAY", q: "  djerba ", hack: "x", guests: ["2", "3"] })).toEqual({
      type: "STAY",
      q: "djerba",
      guests: "2",
    });
  });

  it("never returns empty keys (they would reach the API as the text \"undefined\")", () => {
    const filters = readListingFilters({ page: "2" });
    expect(filters).toEqual({ page: "2" });
    expect(Object.values(filters)).not.toContain(undefined);
  });

  it("drops dates the API would refuse", () => {
    expect(readListingFilters({ checkIn: "2027-04-10", checkOut: "2027-04-08" })).toEqual({ checkIn: "2027-04-10" });
    expect(readListingFilters({ checkOut: "2027-04-12" })).toEqual({});
    expect(readListingFilters({ checkIn: "10/04/2027" })).toEqual({});
  });
});

describe("listingsHref", () => {
  it("changes a filter and goes back to page 1", () => {
    expect(listingsHref({ type: "STAY", page: "3" }, { q: "tozeur" })).toBe("/listings?type=STAY&q=tozeur");
  });

  it("removes a filter set to undefined", () => {
    expect(listingsHref({ type: "STAY", country: "tunisia" }, { country: undefined })).toBe("/listings?type=STAY");
    expect(listingsHref({})).toBe("/listings");
  });
});

describe("bookingQuery", () => {
  it("carries only the trip details to the listing page", () => {
    expect(bookingQuery({ q: "djerba", checkIn: "2027-04-13", checkOut: "2027-04-15", guests: "2" })).toBe(
      "?checkIn=2027-04-13&checkOut=2027-04-15&guests=2",
    );
    expect(bookingQuery({ q: "djerba" })).toBe("");
  });
});
