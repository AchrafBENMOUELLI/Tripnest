"use client";

import { useActionState } from "react";
import Link from "next/link";
import { MailCheckIcon } from "lucide-react";
import { requestPasswordReset } from "@/app/[lang]/(auth)/actions";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { Field, FormError } from "./form-parts";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  const m = useMessages();
  const t = m.auth;

  if (state?.sent) {
    return (
      <div className="flex flex-col gap-6" role="status">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
          <MailCheckIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-4xl tracking-[-0.02em]">{t.inboxTitle}</h1>
          <p className="text-muted-foreground">{t.inboxText(state.email ?? "")}</p>
        </div>
        <p className="rounded-2xl bg-sand/50 p-4 text-sm leading-relaxed">
          {t.demoNote}
        </p>
        <Link href="/login" className="font-bold text-forest hover:underline">
          {t.backToLogin}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em]">{t.forgotTitle}</h1>
        <p className="text-muted-foreground">{t.forgotText}</p>
      </div>
      <form action={action} className="flex flex-col gap-5">
        <FormError message={state?.error} />
        <Field label={t.email} name="email" type="email" autoComplete="email" required defaultValue={state?.email} />
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t.sending : t.sendLink}
        </Button>
      </form>
      <p className="text-center text-muted-foreground">
        {t.remembered}{" "}
        <Link href="/login" className="font-bold text-forest hover:underline">
          {m.common.signIn}
        </Link>
      </p>
    </div>
  );
}
