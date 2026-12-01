import type { Booking } from "@/types";

/** One label + badge color for a booking's status and payment together. */
export function bookingStatus(b: Pick<Booking, "status" | "paymentStatus">) {
  if (b.status === "CANCELLED") {
    return { label: b.paymentStatus === "REFUNDED" ? "Cancelled · refunded" : "Cancelled", variant: "danger" as const };
  }
  if (b.paymentStatus === "PAID") return { label: "Confirmed · paid", variant: "success" as const };
  return { label: "Awaiting payment", variant: "warning" as const };
}

/** Last day of the booking ("YYYY-MM-DD"): check-out for stays, the day itself for experiences. */
export function lastDay(b: Pick<Booking, "startDate" | "endDate">) {
  return (b.endDate ?? b.startDate).slice(0, 10);
}

/** Not cancelled and not over yet. */
export function isUpcoming(b: Booking, today = new Date().toISOString().slice(0, 10)) {
  return b.status !== "CANCELLED" && lastDay(b) >= today;
}
