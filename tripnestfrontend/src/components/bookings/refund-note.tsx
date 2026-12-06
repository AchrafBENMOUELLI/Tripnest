import { getMessages } from "@/i18n/server";
import { formatPrice } from "@/lib/format";
import type { Booking } from "@/types";

/** Under a cancelled paid booking: how much came back ("TND 300 refunded"), or that nothing did. */
export async function RefundNote({ booking, currency }: { booking: Pick<Booking, "status" | "refundAmount">; currency: string }) {
  if (booking.status !== "CANCELLED" || booking.refundAmount === null) return null;
  const m = await getMessages();
  const amount = Number(booking.refundAmount);
  return (
    <p className="text-sm text-muted-foreground">
      {amount > 0 ? m.cancellation.refunded(formatPrice(amount, currency, m.locale)) : m.cancellation.notRefunded}
    </p>
  );
}
