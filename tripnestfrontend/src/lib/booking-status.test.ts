import { describe, expect, it } from "vitest";
import type { Booking } from "@/types";
import { bookingStatus, isUpcoming, lastDay } from "./booking-status";

const booking = (over: Partial<Booking>) =>
  ({ status: "PENDING", paymentStatus: "UNPAID", startDate: "2027-04-10T00:00:00.000Z", endDate: "2027-04-13T00:00:00.000Z", ...over }) as Booking;

describe("bookingStatus", () => {
  it("gives one label and color for status and payment together", () => {
    expect(bookingStatus(booking({}))).toEqual({ label: "Awaiting payment", variant: "warning" });
    expect(bookingStatus(booking({ status: "CONFIRMED", paymentStatus: "PAID" }))).toEqual({ label: "Confirmed · paid", variant: "success" });
    expect(bookingStatus(booking({ status: "CANCELLED", paymentStatus: "REFUNDED" })).label).toBe("Cancelled · refunded");
    expect(bookingStatus(booking({ status: "CANCELLED" })).label).toBe("Cancelled");
  });
});

describe("isUpcoming", () => {
  it("counts a stay as upcoming until its check-out day", () => {
    expect(isUpcoming(booking({}), "2027-04-13")).toBe(true);
    expect(isUpcoming(booking({}), "2027-04-14")).toBe(false);
  });

  it("uses the experience's single day and ignores cancelled bookings", () => {
    expect(lastDay(booking({ endDate: null }))).toBe("2027-04-10");
    expect(isUpcoming(booking({ status: "CANCELLED" }), "2027-01-01")).toBe(false);
  });
});
