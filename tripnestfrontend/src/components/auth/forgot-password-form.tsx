"use client";

import { useActionState } from "react";
import Link from "next/link";
import { MailCheckIcon } from "lucide-react";
import { requestPasswordReset } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "./form-parts";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);

  if (state?.sent) {
    return (
      <div className="flex flex-col gap-6" role="status">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
          <MailCheckIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-4xl tracking-[-0.02em]">Check your inbox</h1>
          <p className="text-muted-foreground">
            If an account uses <strong className="text-ink">{state.email}</strong>, we&apos;ve sent a link to choose a new
            password. It works once, for 30 minutes.
          </p>
        </div>
        <p className="rounded-2xl bg-sand/50 p-4 text-sm leading-relaxed">
          <strong>Local demo:</strong> emails are simulated. The link is printed in the terminal where the API runs (the line
          starting with <code className="font-mono">[simulated email</code>).
        </p>
        <Link href="/login" className="font-bold text-forest hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em]">Forgot your password?</h1>
        <p className="text-muted-foreground">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      </div>
      <form action={action} className="flex flex-col gap-5">
        <FormError message={state?.error} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.email} />
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Sending..." : "Send reset link"}
        </Button>
      </form>
      <p className="text-center text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className="font-bold text-forest hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
