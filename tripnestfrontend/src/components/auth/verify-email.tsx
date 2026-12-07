"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2Icon, Loader2Icon, MailWarningIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { confirmEmail, type ConfirmResult } from "@/lib/actions/email-verification";

/**
 * The page the confirmation email links to. The link is spent from the browser after the page
 * loads, not when it is fetched: mail scanners that open links can't use it up.
 */
export function VerifyEmail() {
  const token = useSearchParams().get("token") ?? "";
  const m = useMessages();
  const t = m.verifyEmail;
  const [result, setResult] = useState<ConfirmResult | null>(token ? null : "invalid");
  const sent = useRef(false); // once, even when React runs effects twice in development

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    confirmEmail(token).then(setResult, () => setResult("failed"));
  }, [token]);

  if (!result) {
    return (
      <div role="status" className="flex items-center gap-3 text-muted-foreground">
        <Loader2Icon className="size-5 animate-spin" aria-hidden />
        {t.checking}
      </div>
    );
  }

  if (result === "confirmed") {
    return (
      <div className="flex flex-col items-start gap-4">
        <CheckCircle2Icon className="size-10 text-success" aria-hidden />
        <h1 className="font-display text-4xl tracking-[-0.02em]">{t.confirmed}</h1>
        <p className="text-muted-foreground">{t.confirmedText}</p>
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          {t.continue}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <MailWarningIcon className="size-10 text-warning" aria-hidden />
      <h1 className="font-display text-4xl tracking-[-0.02em]">{t.title}</h1>
      <p role="alert" className="text-muted-foreground">
        {result === "invalid" ? `${m.apiErrors.verifyLinkInvalid} ${t.invalidText}` : t.failed}
      </p>
      <Link href="/login" className={buttonVariants({ variant: "outline", size: "lg" })}>
        {t.signIn}
      </Link>
    </div>
  );
}
