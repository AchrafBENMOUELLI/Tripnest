"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { login } from "@/app/[lang]/(auth)/actions";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { Field, FormError } from "./form-parts";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const justReset = params.get("reset") === "done";
  const [state, action, pending] = useActionState(login, undefined);
  const m = useMessages();
  const t = m.auth;
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em]">{t.welcomeBack}</h1>
        <p className="text-muted-foreground">
          {next ? t.continueText : t.loginText}
        </p>
      </div>

      <form action={action} className="flex flex-col gap-5">
        <input type="hidden" name="next" value={next} />
        {justReset && !state?.error && (
          <p role="status" className="rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-forest">
            {t.passwordChanged}
          </p>
        )}
        <FormError message={state?.error} />
        <Field label={t.email} name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} />
        <div className="flex flex-col gap-2">
          <Field label={t.password} name="password" type="password" autoComplete="current-password" required />
          <Link href="/forgot-password" className="w-fit text-sm font-semibold text-forest hover:underline">
            {t.forgotLink}
          </Link>
        </div>
        <Button type="submit" size="lg" disabled={pending} className="mt-1">
          {pending ? t.signingIn : m.common.signIn}
        </Button>
      </form>

      <p className="text-center text-muted-foreground">
        {t.newHere}{" "}
        <Link href={registerHref} className="font-bold text-forest hover:underline">
          {t.createAccount}
        </Link>
      </p>
    </div>
  );
}
