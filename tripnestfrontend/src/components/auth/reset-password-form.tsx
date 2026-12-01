"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { resetPassword } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "./form-parts";

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [state, action, pending] = useActionState(resetPassword, undefined);

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl tracking-[-0.02em]">This link is incomplete</h1>
        <p className="text-muted-foreground">Open the full link from the email, or ask for a new one.</p>
        <Link href="/forgot-password" className="font-bold text-forest hover:underline">
          Get a new reset link
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em]">Choose a new password</h1>
        <p className="text-muted-foreground">After this, sign in with your new password.</p>
      </div>
      <form action={action} className="flex flex-col gap-5">
        <input type="hidden" name="token" value={token} />
        <FormError message={state?.error} />
        <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." />
        <Field label="Repeat the new password" name="confirm" type="password" autoComplete="new-password" required minLength={8} />
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving..." : "Change password"}
        </Button>
      </form>
      {state?.error?.includes("expired") && (
        <Link href="/forgot-password" className="text-center font-bold text-forest hover:underline">
          Get a new reset link
        </Link>
      )}
    </div>
  );
}
