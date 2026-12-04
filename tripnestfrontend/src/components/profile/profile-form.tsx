"use client";

import { useActionState, useEffect } from "react";
import { Field, FormError } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { toast } from "@/components/shared/toaster";
import { updateProfile } from "@/lib/actions/profile";
import { AvatarField } from "./avatar-field";

export function ProfileForm({ firstName, lastName, phone, avatarUrl }: { firstName: string; lastName: string; phone: string; avatarUrl: string }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  const m = useMessages();
  const t = m.profile;
  useEffect(() => {
    if (state?.ok) toast.success(t.saved);
  }, [state, t.saved]);
  return (
    <form action={action} className="flex flex-col gap-5">
      <FormError message={state?.error} />
      <AvatarField initial={avatarUrl} firstName={firstName} lastName={lastName} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.firstName} name="firstName" autoComplete="given-name" required defaultValue={firstName} />
        <Field label={t.lastName} name="lastName" autoComplete="family-name" required defaultValue={lastName} />
      </div>
      <Field label={t.phone} name="phone" type="tel" autoComplete="tel" defaultValue={phone} hint={t.phoneHint} />
      <Button type="submit" size="lg" disabled={pending} className="w-fit">
        {pending ? m.common.saving : t.save}
      </Button>
    </form>
  );
}
