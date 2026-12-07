"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { login } from "@/app/[lang]/(auth)/actions";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { Field, FormError } from "./form-parts";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const [state, action, pending] = useActionState(login, undefined);
  const m = useMessages();
  const t = m.auth;
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  if (state?.challenge) {
    // A new challenge (a new sign-in) starts on the app's code again.
    return (
      <CodeStep
        key={state.challenge}
        action={action}
        pending={pending}
        challenge={state.challenge}
        startWithRecovery={state.recovery ?? false}
        email={state.values?.email ?? ""}
        next={next}
        error={state.error}
      />
    );
  }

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

/** Second step for accounts with two-step sign-in: the 6-digit code from the app, or a recovery code. */
function CodeStep({
  action,
  pending,
  challenge,
  startWithRecovery,
  email,
  next,
  error,
}: {
  action: (data: FormData) => void;
  pending: boolean;
  challenge: string;
  startWithRecovery: boolean;
  email: string;
  next: string;
  error?: string;
}) {
  const m = useMessages();
  const t = m.auth.twoStep;
  const [recovery, setRecovery] = useState(startWithRecovery);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em]">{t.title}</h1>
        <p className="text-muted-foreground">{recovery ? t.recoveryText : t.text}</p>
        {email && <p className="break-all text-sm font-semibold">{email}</p>}
      </div>

      <form action={action} className="flex flex-col gap-5">
        <input type="hidden" name="challenge" value={challenge} />
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="method" value={recovery ? "recovery" : "app"} />
        <FormError message={error} />
        {recovery ? (
          <Field
            key="recovery"
            label={t.recovery}
            name="code"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            autoFocus
            maxLength={32}
          />
        ) : (
          <Field
            key="app"
            label={t.code}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            autoFocus
          />
        )}
        <Button type="submit" size="lg" disabled={pending} className="mt-1">
          {pending ? t.verifying : t.verify}
        </Button>
        <div className="flex flex-col items-start gap-3">
          <button type="button" onClick={() => setRecovery(!recovery)} className="text-sm font-semibold text-forest hover:underline">
            {recovery ? t.useApp : t.useRecovery}
          </button>
          <button type="submit" name="intent" value="restart" formNoValidate className="text-sm font-semibold text-muted-foreground hover:underline">
            {t.startOver}
          </button>
        </div>
      </form>
    </div>
  );
}
