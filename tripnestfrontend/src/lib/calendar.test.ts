import { describe, expect, it } from "vitest";
import type { ListingCalendar } from "@/types";
import { monthGrid, readMonth, shiftMonth } from "./calendar";

const base: ListingCalendar = {
  listing: { id: 1, title: "Riad", type: "STAY", maxGuests: 4 },
  from: "2027-04-01T00:00:00.000Z",
  to: "2027-05-01T00:00:00.000Z",
  bookings: [],
  blocks: [],
};
const booking = (startDate: string, endDate: string | null, status: "PENDING" | "CONFIRMED", guests = 2) => ({
  id: 1,
  startDate: `${startDate}T00:00:00.000Z`,
  endDate: endDate && `${endDate}T00:00:00.000Z`,
  guests,
  status,
  paymentStatus: status === "CONFIRMED" ? ("PAID" as const) : ("UNPAID" as const),
  user: { firstName: "Sami", lastName: "T" },
});

describe("calendar helpers", () => {
  it("reads ?month=, falling back to the current month", () => {
    const now = new Date("2027-04-15T10:00:00Z");
    expect(readMonth("2027-12", now)).toBe("2027-12");
    expect(readMonth("2027-13", now)).toBe("2027-04");
    expect(readMonth(undefined, now)).toBe("2027-04");
  });

  it("moves across years", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2027-12", 1)).toBe("2028-01");
  });

  it("starts weeks on Monday and fills whole weeks", () => {
    const cells = monthGrid(base, "2027-04"); // 1 April 2027 is a Thursday
    expect(cells.slice(0, 3)).toEqual([null, null, null]);
    expect(cells[3]?.date).toBe("2027-04-01");
    expect(cells.length % 7).toBe(0);
  });

  it("marks the nights of a stay, but not its check-out day", () => {
    const cells = monthGrid({ ...base, bookings: [booking("2027-04-10", "2027-04-13", "CONFIRMED")] }, "2027-04");
    const at = (d: string) => cells.find((c) => c?.date === d)!;
    expect(at("2027-04-10").stay).toMatchObject({ name: "Sami", confirmed: true, arrives: true });
    expect(at("2027-04-12").stay?.arrives).toBe(false);
    expect(at("2027-04-13").stay).toBeNull();
  });

  it("counts places on experience days and closed days, last day included", () => {
    const cells = monthGrid(
      {
        ...base,
        bookings: [booking("2027-04-05", null, "PENDING", 3)],
        blocks: [{ id: 1, startDate: "2027-04-20T00:00:00.000Z", endDate: "2027-04-21T00:00:00.000Z", reason: "Works" }],
      },
      "2027-04",
    );
    const at = (d: string) => cells.find((c) => c?.date === d)!;
    expect(at("2027-04-05")).toMatchObject({ taken: 3, pendingOnly: true });
    expect(at("2027-04-21").closed).toEqual({ reason: "Works" });
    expect(at("2027-04-22").closed).toBeNull();
  });
});
