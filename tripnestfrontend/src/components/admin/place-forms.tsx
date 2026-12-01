"use client";

import { useActionState, useEffect, useRef } from "react";
import { CircleCheckIcon } from "lucide-react";
import { Field, FormError } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createCountry, createDestination, type AdminFormState } from "@/lib/actions/admin";
import type { Country } from "@/types";

function Saved({ state, what }: { state: AdminFormState; what: string }) {
  if (!state?.ok) return null;
  return (
    <p role="status" className="flex items-center gap-2 rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-forest">
      <CircleCheckIcon className="size-4" aria-hidden="true" /> {what} added.
    </p>
  );
}

/** Clears the form after a successful add. */
function useResetOnSuccess(state: AdminFormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export function CountryForm() {
  const [state, action, pending] = useActionState(createCountry, undefined);
  const ref = useResetOnSuccess(state);
  const v = state?.ok ? undefined : state?.values;
  return (
    <form ref={ref} action={action} className="flex flex-col gap-4">
      <FormError message={state?.error} />
      <Saved state={state} what="Country" />
      <Field label="Name" name="name" required placeholder="Morocco" defaultValue={v?.name} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Country code" name="code" required maxLength={2} placeholder="MA" defaultValue={v?.code} hint="2 letters (ISO)" />
        <Field label="Currency" name="currency" required maxLength={3} placeholder="MAD" defaultValue={v?.currency} hint="3 letters (ISO)" />
      </div>
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Adding..." : "Add country"}
      </Button>
    </form>
  );
}

export function DestinationForm({ countries }: { countries: Country[] }) {
  const [state, action, pending] = useActionState(createDestination, undefined);
  const ref = useResetOnSuccess(state);
  const v = state?.ok ? undefined : state?.values;
  return (
    <form ref={ref} action={action} className="flex flex-col gap-4">
      <FormError message={state?.error} />
      <Saved state={state} what="Destination" />
      <div className="flex flex-col gap-2">
        <Label htmlFor="dest-country" className="text-sm font-bold">
          Country
        </Label>
        <select
          id="dest-country"
          name="countryId"
          required
          defaultValue={v?.countryId ?? ""}
          className="h-12 rounded-xl border border-input bg-white px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="" disabled>
            Choose a country
          </option>
          {countries.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" required placeholder="Marrakech" defaultValue={v?.name} />
        <Field label="Region" name="region" required placeholder="Marrakech-Safi" defaultValue={v?.region} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="dest-description" className="text-sm font-bold">
          Description
        </Label>
        <textarea
          id="dest-description"
          name="description"
          required
          rows={3}
          maxLength={2000}
          defaultValue={v?.description}
          className="rounded-xl border border-input bg-white px-4 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      <Field label="Photo link (optional)" name="imageUrl" type="url" placeholder="https://..." defaultValue={v?.imageUrl} />
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Adding..." : "Add destination"}
      </Button>
    </form>
  );
}
