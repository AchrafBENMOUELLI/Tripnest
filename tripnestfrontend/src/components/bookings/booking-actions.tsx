"use client";

import { useState, useTransition } from "react";
import { CreditCardIcon } from "lucide-react";
import { cancelBooking, payBooking } from "@/lib/actions/bookings";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";

/** Pay (simulated) and cancel buttons for one booking. The list refreshes after each action. */
export function BookingActions({ id, canPay, canCancel, total }: { id: number; canPay: boolean; canCancel: boolean; total: string }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useMessages().bookings;

  function run(action: typeof payBooking) {
    setError(null);
    startTransition(async () => {
      const result = await action(id);
      if (!result.ok) setError(result.error);
      setConfirming(false);
    });
  }

  if (!canPay && !canCancel) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {canPay && (
          <Button size="sm" disabled={pending} onClick={() => run(payBooking)}>
            <CreditCardIcon data-icon="inline-start" aria-hidden="true" />
            {t.pay(total)}
          </Button>
        )}
        {canCancel &&
          (confirming ? (
            <>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(cancelBooking)}>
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
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
