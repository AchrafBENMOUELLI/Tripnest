"use client";

import { useActionState } from "react";
import { CircleCheckIcon } from "lucide-react";
import { Field, FormError } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";
import { updateProfile } from "@/lib/actions/profile";

export function ProfileForm({ firstName, lastName, phone, avatarUrl }: { firstName: string; lastName: string; phone: string; avatarUrl: string }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="flex flex-col gap-5">
      <FormError message={state?.error} />
      {state?.ok && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-forest">
          <CircleCheckIcon className="size-4" aria-hidden="true" /> Profile saved.
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" name="firstName" autoComplete="given-name" required defaultValue={firstName} />
        <Field label="Last name" name="lastName" autoComplete="family-name" required defaultValue={lastName} />
      </div>
      <Field
        label="Profile photo link (optional)"
        name="avatarUrl"
        type="url"
        defaultValue={avatarUrl}
        placeholder="https://..."
        hint="A link to a square photo of you. Leave empty to show your initials."
      />
      <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={phone} hint="Hosts see it on your bookings." />
      <Button type="submit" size="lg" disabled={pending} className="w-fit">
        {pending ? "Saving..." : "Save changes"}
      </Button>
    </form>
  );
}
