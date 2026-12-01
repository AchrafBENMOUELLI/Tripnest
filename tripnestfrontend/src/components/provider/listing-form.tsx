"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { BedDoubleIcon, CompassIcon } from "lucide-react";
import { FormError } from "@/components/auth/form-parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { saveListing, type ListingFormValues } from "@/lib/actions/listings";
import { cn } from "@/lib/utils";
import type { Destination, ListingType, ProviderListing } from "@/types";

const control =
  "w-full scroll-mt-28 rounded-xl border border-input bg-white px-4 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20";

function initialValues(listing: ProviderListing | null): ListingFormValues {
  return {
    type: listing?.type ?? "STAY",
    title: listing?.title ?? "",
    description: listing?.description ?? "",
    destinationId: listing ? String(listing.destination.id) : "",
    price: listing ? String(Number(listing.price)) : "",
    maxGuests: listing ? String(listing.maxGuests) : "2",
    durationHours: listing?.durationHours ? String(listing.durationHours) : "",
    address: listing?.address ?? "",
    imageUrls: listing?.imageUrls.join("\n") ?? "",
  };
}

const types: { value: ListingType; label: string; text: string; icon: typeof BedDoubleIcon }[] = [
  { value: "STAY", label: "A stay", text: "Priced per night", icon: BedDoubleIcon },
  { value: "EXPERIENCE", label: "An experience", text: "Priced per person", icon: CompassIcon },
];

export function ListingForm({ listing, destinations }: { listing: ProviderListing | null; destinations: Destination[] }) {
  const [state, action, pending] = useActionState(saveListing.bind(null, listing?.id ?? null), undefined);
  const values = state?.values ?? initialValues(listing);
  const errors = state?.fieldErrors ?? {};
  const [type, setType] = useState<ListingType>(values.type);
  const [destinationId, setDestinationId] = useState(values.destinationId);
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // After a failed save, bring the first field to fix into view (the button is far below).
  useEffect(() => {
    if (state?.error) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  const currency = destinations.find((d) => String(d.id) === destinationId)?.country.currency;
  const groups = Map.groupBy(destinations, (d) => d.country.name);

  /** Label, control and error message wired together for screen readers. */
  function field(name: keyof ListingFormValues, label: string, input: (props: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => React.ReactNode, hint?: string) {
    const id = `${uid}-${name}`;
    const error = errors[name];
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
    return (
      <div className="flex flex-col gap-2">
        <Label htmlFor={id} className="text-sm font-bold">
          {label}
        </Label>
        {input({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
        {hint && (
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="text-sm font-semibold text-danger">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} noValidate className="flex flex-col gap-8">
      <FormError message={state?.error} />

      <section className="flex flex-col gap-5 rounded-3xl border border-border bg-white p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">What are you offering?</h2>
        {listing ? (
          <>
            <input type="hidden" name="type" value={type} />
            <p className="text-muted-foreground">
              This is {type === "STAY" ? "a stay, priced per night" : "an experience, priced per person"}. The type can&apos;t change after
              creation.
            </p>
          </>
        ) : (
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="sr-only">Listing type</legend>
            {types.map(({ value, label, text, icon: Icon }) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer flex-col gap-1.5 rounded-2xl border-2 p-4 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                  type === value ? "border-forest bg-mint/40" : "border-border hover:border-input",
                )}
              >
                <input type="radio" name="type" value={value} checked={type === value} onChange={() => setType(value)} className="sr-only" />
                <Icon className={cn("size-5", type === value ? "text-forest" : "text-muted-foreground")} aria-hidden="true" />
                <span className="font-bold">{label}</span>
                <span className="text-sm text-muted-foreground">{text}</span>
              </label>
            ))}
          </fieldset>
        )}

        {field("title", "Title", (p) => (
          <input {...p} name="title" defaultValue={values.title} maxLength={120} className={cn(control, "h-12")} placeholder={type === "STAY" ? "Sea-view riad in the medina" : "Sunset camel ride"} />
        ))}
        {field("description", "Description", (p) => (
          <textarea {...p} name="description" defaultValue={values.description} rows={6} maxLength={5000} className={cn(control, "py-3 leading-relaxed")} />
        ), "What makes it special, what's included, what guests should know.")}
      </section>

      <section className="flex flex-col gap-5 rounded-3xl border border-border bg-white p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">Where and how much</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {field("destinationId", "Destination", (p) => (
            <select {...p} name="destinationId" value={destinationId} onChange={(e) => setDestinationId(e.target.value)} className={cn(control, "h-12")}>
              <option value="" disabled>
                Choose a destination
              </option>
              {[...groups].map(([country, list]) => (
                <optgroup key={country} label={country}>
                  {list.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          ))}
          {field("address", "Address (optional)", (p) => (
            <input {...p} name="address" defaultValue={values.address} maxLength={200} className={cn(control, "h-12")} autoComplete="street-address" />
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          {field("price", `Price per ${type === "STAY" ? "night" : "person"}${currency ? ` (${currency})` : ""}`, (p) => (
            <input {...p} name="price" type="number" min={1} step="0.01" inputMode="decimal" defaultValue={values.price} className={cn(control, "h-12")} />
          ), currency ? undefined : "In the destination's currency.")}
          {field("maxGuests", type === "STAY" ? "Max guests" : "Max group size", (p) => (
            <input {...p} name="maxGuests" type="number" min={1} max={100} inputMode="numeric" defaultValue={values.maxGuests} className={cn(control, "h-12")} />
          ))}
          {type === "EXPERIENCE" &&
            field("durationHours", "Duration (hours)", (p) => (
              <input {...p} name="durationHours" type="number" min={1} max={72} inputMode="numeric" defaultValue={values.durationHours} className={cn(control, "h-12")} />
            ))}
        </div>
      </section>

      <section className="flex flex-col gap-5 rounded-3xl border border-border bg-white p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">Photos</h2>
        {field("imageUrls", "Photo links", (p) => (
          <textarea {...p} name="imageUrls" defaultValue={values.imageUrls} rows={4} className={cn(control, "py-3 font-mono text-sm")} placeholder="https://..." />
        ), "One link per line, up to 20. The first one is the cover photo.")}
      </section>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving..." : listing ? "Save changes" : "Publish listing"}
        </Button>
        <Link href="/provider/listings" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
