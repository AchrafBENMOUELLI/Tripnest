"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { PencilIcon, Trash2Icon } from "lucide-react";
import { Field, FormError } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  deleteCountry,
  deleteDestination,
  updateCountry,
  updateDestination,
  type AdminFormState,
  type AdminResult,
} from "@/lib/actions/admin";
import type { Country, Destination } from "@/types";
import { toast } from "@/components/shared/toaster";

/** Edit / Delete buttons with a confirmation step; shows the API's refusal (e.g. "still has listings"). */
function RowActions({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => Promise<AdminResult> }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-1">
        {confirming ? (
          <>
            <Button
              size="sm"
              variant="destructive"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await onDelete();
                  if (r.ok) toast.success(`${label} was deleted.`);
                  else setError(r.error); // stays next to the row: it explains why (e.g. still has listings)
                  setConfirming(false);
                })
              }
            >
              Delete {label}?
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${label}`}>
              <PencilIcon aria-hidden="true" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setError(null);
                setConfirming(true);
              }}
              aria-label={`Delete ${label}`}
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Wraps a server action so a successful save closes the inline form. */
function useInlineSave(save: (prev: AdminFormState, data: FormData) => Promise<AdminFormState>, close: () => void) {
  return useActionState(async (prev: AdminFormState, data: FormData) => {
    const result = await save(prev, data);
    if (result?.ok) {
      close();
      toast.success("Changes saved.");
    }
    return result;
  }, undefined);
}

export function CountryHeader({ country, destinationCount }: { country: Country; destinationCount: number }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useInlineSave(updateCountry.bind(null, country.id), () => setEditing(false));

  if (editing) {
    return (
      <form action={action} className="flex flex-col gap-3 rounded-xl bg-muted/60 p-4">
        <FormError message={state?.error} />
        <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
          <Field label="Name" name="name" required defaultValue={state?.values?.name ?? country.name} />
          <Field label="Currency" name="currency" required maxLength={3} defaultValue={state?.values?.currency ?? country.currency} />
        </div>
        <p className="text-sm text-muted-foreground">
          Changing the currency changes how every price in {country.name} is shown. Hosts&apos; amounts stay the same.
        </p>
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={pending}>
            Save
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="text-lg font-bold">
          {country.name} <span className="text-sm font-semibold text-muted-foreground">{country.code}</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Prices in {country.currency} · {destinationCount} {destinationCount === 1 ? "destination" : "destinations"}
        </p>
      </div>
      <RowActions label={country.name} onEdit={() => setEditing(true)} onDelete={() => deleteCountry(country.id)} />
    </div>
  );
}

export function DestinationRow({ destination }: { destination: Destination }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useInlineSave(updateDestination.bind(null, destination.id), () => setEditing(false));
  const v = state?.values;
  const count = destination._count?.listings ?? 0;

  if (editing) {
    return (
      <li>
        <form action={action} className="flex flex-col gap-3 rounded-xl bg-muted/60 p-4">
          <FormError message={state?.error} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" name="name" required defaultValue={v?.name ?? destination.name} />
            <Field label="Region" name="region" required defaultValue={v?.region ?? destination.region} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`desc-${destination.id}`} className="text-sm font-bold">
              Description
            </Label>
            <textarea
              id={`desc-${destination.id}`}
              name="description"
              rows={3}
              defaultValue={v?.description ?? destination.description}
              className="rounded-xl border border-input bg-white px-4 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
          <Field label="Photo link" name="imageUrl" type="url" defaultValue={v?.imageUrl ?? destination.imageUrl ?? ""} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              Save
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <Link href={`/destinations/${destination.slug}`} className="font-semibold hover:text-forest hover:underline">
          {destination.name}
        </Link>
        <p className="truncate text-sm text-muted-foreground">
          {destination.region} · {count} {count === 1 ? "listing" : "listings"}
        </p>
      </div>
      <RowActions label={destination.name} onEdit={() => setEditing(true)} onDelete={() => deleteDestination(destination.id)} />
    </li>
  );
}
