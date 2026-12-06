"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { BedDoubleIcon, CompassIcon } from "lucide-react";
import { FormError } from "@/components/auth/form-parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/shared/select-field";
import { useMessages } from "@/i18n/client";
import { saveListing, type ListingFormValues } from "@/lib/actions/listings";
import { LocationField } from "./location-field";
import { PhotoField } from "./photo-field";
import { POLICY_NAMES } from "@/lib/cancellation";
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
    cancellationPolicy: listing?.cancellationPolicy ?? "FLEXIBLE",
    weekendPrice: listing?.weekendPrice != null ? String(Number(listing.weekendPrice)) : "",
    maxGuests: listing ? String(listing.maxGuests) : "2",
    durationHours: listing?.durationHours ? String(listing.durationHours) : "",
    address: listing?.address ?? "",
    imageUrls: listing?.imageUrls.join("\n") ?? "",
    latitude: listing?.latitude != null ? String(listing.latitude) : "",
    longitude: listing?.longitude != null ? String(listing.longitude) : "",
  };
}

export function ListingForm({ listing, destinations }: { listing: ProviderListing | null; destinations: Destination[] }) {
  const [state, action, pending] = useActionState(saveListing.bind(null, listing?.id ?? null), undefined);
  const m = useMessages();
  const t = m.listingForm;
  const types: { value: ListingType; label: string; text: string; icon: typeof BedDoubleIcon }[] = [
    { value: "STAY", label: t.aStay, text: t.pricedPerNight, icon: BedDoubleIcon },
    { value: "EXPERIENCE", label: t.anExperience, text: t.pricedPerPerson, icon: CompassIcon },
  ];
  const values = state?.values ?? initialValues(listing);
  const errors = state?.fieldErrors ?? {};
  const [type, setType] = useState<ListingType>(values.type);
  const [destinationId, setDestinationId] = useState(values.destinationId);
  const [policy, setPolicy] = useState(values.cancellationPolicy);
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // After a failed save, bring the first field to fix into view (the button is far below).
  useEffect(() => {
    if (state?.error) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  const country = destinations.find((d) => String(d.id) === destinationId)?.country;
  const currency = country?.currency;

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
        <h2 className="text-lg font-extrabold">{t.whatOffering}</h2>
        {listing ? (
          <>
            <input type="hidden" name="type" value={type} />
            <p className="text-muted-foreground">{t.thisIs(type === "STAY")}</p>
          </>
        ) : (
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="sr-only">{t.listingType}</legend>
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

        {field("title", t.title, (p) => (
          <input {...p} name="title" defaultValue={values.title} maxLength={120} className={cn(control, "h-12")} placeholder={type === "STAY" ? t.titlePlaceholderStay : t.titlePlaceholderExperience} />
        ))}
        {field("description", t.description, (p) => (
          <textarea {...p} name="description" defaultValue={values.description} rows={6} maxLength={5000} className={cn(control, "py-3 leading-relaxed")} />
        ), t.descriptionHint)}
      </section>

      <section className="flex flex-col gap-5 rounded-3xl border border-border bg-white p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">{t.whereAndHowMuch}</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {field("destinationId", t.destination, (p) => (
            <SelectField
              {...p}
              name="destinationId"
              value={destinationId}
              onValueChange={setDestinationId}
              placeholder={t.chooseDestination}
              options={destinations.map((d) => ({ value: String(d.id), label: d.name, group: d.country.name }))}
              className="scroll-mt-28"
            />
          ))}
          {field("address", t.address, (p) => (
            <input {...p} name="address" defaultValue={values.address} maxLength={200} className={cn(control, "h-12")} autoComplete="street-address" />
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          {field("price", t.pricePer(type === "STAY", currency), (p) => (
            <input {...p} name="price" type="number" min={1} step="0.01" inputMode="decimal" defaultValue={values.price} className={cn(control, "h-12")} />
          ), currency ? undefined : t.inCurrency)}
          {type === "STAY" &&
            field("weekendPrice", t.weekendPrice(currency), (p) => (
              <input {...p} name="weekendPrice" type="number" min={1} step="0.01" inputMode="decimal" defaultValue={values.weekendPrice} className={cn(control, "h-12")} />
            ), t.weekendHint)}
          {field("maxGuests", type === "STAY" ? t.maxGuests : t.maxGroup, (p) => (
            <input {...p} name="maxGuests" type="number" min={1} max={100} inputMode="numeric" defaultValue={values.maxGuests} className={cn(control, "h-12")} />
          ))}
          {type === "EXPERIENCE" &&
            field("durationHours", t.duration, (p) => (
              <input {...p} name="durationHours" type="number" min={1} max={72} inputMode="numeric" defaultValue={values.durationHours} className={cn(control, "h-12")} />
            ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-white p-5 sm:p-7">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-extrabold">{m.cancellation.title}</h2>
          <p className="text-sm text-muted-foreground">{m.cancellation.pickHint}</p>
        </div>
        <fieldset className="grid gap-2 sm:grid-cols-3">
          <legend className="sr-only">{m.cancellation.title}</legend>
          {POLICY_NAMES.map((value) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer flex-col gap-1.5 rounded-2xl border-2 p-4 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                policy === value ? "border-forest bg-mint/40" : "border-border hover:border-input",
              )}
            >
              <input type="radio" name="cancellationPolicy" value={value} checked={policy === value} onChange={() => setPolicy(value)} className="sr-only" />
              <span className="font-bold">{m.cancellation.names[value]}</span>
              <span className="text-sm text-muted-foreground">{m.cancellation.rules[value]}</span>
            </label>
          ))}
        </fieldset>
      </section>

      <section className="flex flex-col gap-3 rounded-3xl border border-border bg-white p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">{t.onTheMap}</h2>
        <p className="text-sm text-muted-foreground">{t.mapHint}</p>
        <LocationField
          initial={values.latitude && values.longitude ? { latitude: Number(values.latitude), longitude: Number(values.longitude) } : null}
          countryCode={country?.code}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-3xl border border-border bg-white p-5 sm:p-7">
        <h2 className="text-lg font-extrabold">{t.photos}</h2>
        <p id={`${uid}-photos-hint`} className="text-sm text-muted-foreground">
          {t.photosHint}
        </p>
        <PhotoField
          initial={values.imageUrls.split(/\s+/).filter(Boolean)}
          invalid={errors.imageUrls ? true : undefined}
          describedBy={`${uid}-photos-hint`}
        />
        {errors.imageUrls && <p className="text-sm font-semibold text-danger">{errors.imageUrls}</p>}
      </section>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? m.common.saving : listing ? t.saveChanges : t.publish}
        </Button>
        <Link href="/provider/listings" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          {m.common.cancel}
        </Link>
      </div>
    </form>
  );
}
