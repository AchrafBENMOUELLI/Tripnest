"use client";

import { useState, useTransition } from "react";
import { CreditCardIcon } from "lucide-react";
import { cancelBooking, getRefundPreview, payBooking } from "@/lib/actions/bookings";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { toast } from "@/components/shared/toaster";
import { formatPrice } from "@/lib/format";
import type { RefundPreview } from "@/types";

/**
 * Pay (simulated) and cancel buttons for one booking. Before cancelling, it shows what comes back
 * (asked from the API: the listing's policy, or everything when the host cancels). The list refreshes after each action.
 */
export function BookingActions({
  id,
  canPay,
  canCancel,
  total,
  currency,
  asHost = false,
}: {
  id: number;
  canPay: boolean;
  canCancel: boolean;
  total: string;
  currency: string;
  asHost?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [refund, setRefund] = useState<RefundPreview | "loading" | "failed">("loading");
  const m = useMessages();
  const t = m.bookings;

  function run(action: typeof payBooking, done: string) {
    startTransition(async () => {
      const result = await action(id);
      if (result.ok) toast.success(done);
      else toast.error(result.error);
      setConfirming(false);
    });
  }

  if (!canPay && !canCancel) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {canPay && (
          <Button size="sm" disabled={pending} onClick={() => run(payBooking, m.toasts.bookingPaid)}>
            <CreditCardIcon data-icon="inline-start" aria-hidden="true" />
            {t.pay(total)}
          </Button>
        )}
        {canCancel &&
          (confirming ? (
            <>
              <p role="status" className="w-full text-sm text-muted-foreground sm:max-w-80">
                {refundText(refund, m, currency, asHost)}
              </p>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(cancelBooking, m.toasts.bookingCancelled)}>
                {t.confirmCancel}
              </Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
                {t.keep}
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setConfirming(true);
                setRefund("loading");
                void getRefundPreview(id).then((preview) => setRefund(preview ?? "failed"));
              }}
            >
              {t.cancel}
            </Button>
          ))}
      </div>
    </div>
  );
}

function refundText(refund: RefundPreview | "loading" | "failed", m: ReturnType<typeof useMessages>, currency: string, asHost: boolean) {
  const t = m.cancellation;
  if (refund === "loading") return t.checking;
  if (refund === "failed") return t.checkFailed;
  if (!refund.paid) return t.nothingPaid;
  const money = (amount: string) => formatPrice(amount, currency, m.locale);
  if (asHost) return t.hostRefund(money(refund.amount));
  const policy = t.names[refund.policy];
  if (refund.percent === 100) return t.full(money(refund.amount));
  if (refund.percent === 0) return t.none(policy);
  return t.part(money(refund.amount), money(refund.totalPrice), refund.percent, policy);
}

