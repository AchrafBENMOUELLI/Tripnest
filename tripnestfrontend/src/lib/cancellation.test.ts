import { describe, expect, it } from "vitest";
import { cancellationTerms, hostKeeps } from "./cancellation";

/** Cancellation policies as the booking card describes them, and what a host keeps after a refund. */
describe("cancellationTerms", () => {
  it("gives the last day of the early rate for each policy (check-in 14 May)", () => {
    expect(cancellationTerms("FLEXIBLE", "2027-05-14", "2027-05-01")).toMatchObject({ early: 100, late: 0, lastEarlyDay: "2027-05-12" });
    expect(cancellationTerms("MODERATE", "2027-05-14", "2027-05-01")).toMatchObject({ early: 100, late: 50, lastEarlyDay: "2027-05-08" });
    expect(cancellationTerms("STRICT", "2027-05-14T00:00:00.000Z", "2027-05-01")).toMatchObject({ early: 50, late: 0, lastEarlyDay: "2027-05-06" });
  });

  it("has no early day left once it has passed", () => {
    expect(cancellationTerms("FLEXIBLE", "2027-05-14", "2027-05-12").lastEarlyDay).toBe("2027-05-12"); // still today
    expect(cancellationTerms("FLEXIBLE", "2027-05-14", "2027-05-13").lastEarlyDay).toBeNull();
  });
});

describe("hostKeeps", () => {
  it("counts what was paid and not refunded", () => {
    expect(hostKeeps({ paidAt: "2027-01-01", totalPrice: "600", refundAmount: null })).toBe(600);
    expect(hostKeeps({ paidAt: "2027-01-01", totalPrice: "600", refundAmount: "300" })).toBe(300);
    expect(hostKeeps({ paidAt: "2027-01-01", totalPrice: "600", refundAmount: "600" })).toBe(0);
    expect(hostKeeps({ paidAt: null, totalPrice: "600", refundAmount: null })).toBe(0);
  });
});
