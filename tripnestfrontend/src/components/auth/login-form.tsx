"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { login } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "./form-parts";

export function LoginForm() {
  const next = useSearchParams().get("next") ?? "";
  const [state, action, pending] = useActionState(login, undefined);
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em]">Welcome back</h1>
        <p className="text-muted-foreground">
          {next ? "Sign in to continue where you left off." : "Sign in to see your trips and bookings."}
        </p>
      </div>

      <form action={action} className="flex flex-col gap-5">
        <input type="hidden" name="next" value={next} />
        <FormError message={state?.error} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" size="lg" disabled={pending} className="mt-1">
          {pending ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <p className="text-center text-muted-foreground">
        New to TripNest?{" "}
        <Link href={registerHref} className="font-bold text-forest hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
