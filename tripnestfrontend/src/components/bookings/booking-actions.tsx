"use client";

import { useState, useTransition } from "react";
import { CreditCardIcon } from "lucide-react";
import { cancelBooking, payBooking } from "@/lib/actions/bookings";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { toast } from "@/components/shared/toaster";

/** Pay (simulated) and cancel buttons for one booking. The list refreshes after each action. */
export function BookingActions({ id, canPay, canCancel, total }: { id: number; canPay: boolean; canCancel: boolean; total: string }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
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
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(cancelBooking, m.toasts.bookingCancelled)}>
                {t.confirmCancel}
              </Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
                {t.keep}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setConfirming(true)}>
              {t.cancel}
            </Button>
          ))}
      </div>
    </div>
  );
}
