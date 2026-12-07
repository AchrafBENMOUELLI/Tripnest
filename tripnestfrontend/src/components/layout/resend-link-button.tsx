"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { resendVerification } from "@/lib/actions/email-verification";

/** "Send again" in the confirm-your-email banner; says it was sent, or how long to wait. */
export function ResendLinkButton() {
  const t = useMessages().verifyEmail;
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div className="flex items-center gap-3">
      {note && (
        <span role="status" className={note.ok ? "font-semibold text-success" : "text-danger"}>
          {note.text}
        </span>
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await resendVerification();
            setNote(result.ok ? { ok: true, text: t.sent } : { ok: false, text: result.error });
          })
        }
      >
        {t.resend}
      </Button>
    </div>
  );
}
