"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CompassIcon, StoreIcon } from "lucide-react";
import { register } from "@/app/[lang]/(auth)/actions";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { Field, FormError } from "./form-parts";

const roles = [
  { value: "TRAVELER", label: "traveling", text: "travelingText", icon: CompassIcon },
  { value: "PROVIDER", label: "hosting", text: "hostingText", icon: StoreIcon },
] as const;

export function RegisterForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const [state, action, pending] = useActionState(register, undefined);
  const m = useMessages();
  const t = m.auth;
  const [role, setRole] = useState(state?.values?.role ?? (params.get("role") === "PROVIDER" ? "PROVIDER" : "TRAVELER"));
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em]">{t.registerTitle}</h1>
        <p className="text-muted-foreground">{t.registerText}</p>
      </div>

      <form action={action} className="flex flex-col gap-5">
        <input type="hidden" name="next" value={next} />
        <FormError message={state?.error} />

        <fieldset className="flex flex-col gap-2">
          <legend className="pb-2 text-sm font-bold">{t.howUse}</legend>
          <div className="grid grid-cols-2 gap-2">
            {roles.map(({ value, label, text, icon: Icon }) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer flex-col gap-2 rounded-2xl border-2 bg-white p-4 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                  role === value ? "border-forest" : "border-border hover:border-input",
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={role === value}
                  onChange={() => setRole(value)}
                  className="sr-only"
                />
                <Icon className={cn("size-5", role === value ? "text-forest" : "text-muted-foreground")} aria-hidden="true" />
                <span className="font-bold">{t[label]}</span>
                <span className="text-sm leading-snug text-muted-foreground">{t[text]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.firstName} name="firstName" autoComplete="given-name" required defaultValue={state?.values?.firstName} />
          <Field label={t.lastName} name="lastName" autoComplete="family-name" required defaultValue={state?.values?.lastName} />
        </div>
        <Field label={t.email} name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} />
        <Field
          label={t.password}
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint={t.passwordHint}
        />
        <Button type="submit" size="lg" disabled={pending} className="mt-1">
          {pending ? t.creating : t.create}
        </Button>
      </form>

      <p className="text-center text-muted-foreground">
        {t.haveAccount}{" "}
        <Link href={loginHref} className="font-bold text-forest hover:underline">
          {m.common.signIn}
        </Link>
      </p>
    </div>
  );
}
