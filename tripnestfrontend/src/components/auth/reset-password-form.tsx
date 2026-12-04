"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { resetPassword } from "@/app/[lang]/(auth)/actions";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { Field, FormError } from "./form-parts";

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [state, action, pending] = useActionState(resetPassword, undefined);
  const m = useMessages();
  const t = m.auth;

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl tracking-[-0.02em]">{t.incompleteTitle}</h1>
        <p className="text-muted-foreground">{t.incompleteText}</p>
        <Link href="/forgot-password" className="font-bold text-forest hover:underline">
          {t.newLink}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em]">{t.resetTitle}</h1>
        <p className="text-muted-foreground">{t.resetText}</p>
      </div>
      <form action={action} className="flex flex-col gap-5">
        <input type="hidden" name="token" value={token} />
        <FormError message={state?.error} />
        <Field label={t.newPassword} name="password" type="password" autoComplete="new-password" required minLength={8} hint={t.passwordHint} />
        <Field label={t.repeatPassword} name="confirm" type="password" autoComplete="new-password" required minLength={8} />
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? m.common.saving : t.changePassword}
        </Button>
      </form>
      {state?.expired && (
        <Link href="/forgot-password" className="text-center font-bold text-forest hover:underline">
          {t.newLink}
        </Link>
      )}
    </div>
  );
}
