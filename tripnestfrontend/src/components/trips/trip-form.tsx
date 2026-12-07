"use client";

import { useActionState, useId } from "react";
import Link from "next/link";
import { FormError } from "@/components/auth/form-parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useMessages } from "@/i18n/client";
import { saveTrip } from "@/lib/actions/trips";
import { cn } from "@/lib/utils";
import type { Destination, Trip } from "@/types";

const control =
  "w-full rounded-xl border border-input bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** Create a trip, or edit one when `trip` is given. */
export function TripForm({ destinations, trip }: { destinations: Destination[]; trip?: Trip }) {
  const [state, action, pending] = useActionState(saveTrip.bind(null, trip?.id ?? null), undefined);
  const uid = useId();
  const m = useMessages();
  const t = m.trips.form;
  const v = state?.values ?? (trip && {
    title: trip.title,
    startDate: trip.startDate.slice(0, 10),
    endDate: trip.endDate.slice(0, 10),
    notes: trip.notes ?? "",
    destinationIds: trip.destinations.map((d) => String(d.id)),
  });
  const groups = Map.groupBy(destinations, (d) => d.country.name);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-5 sm:p-7">
      <FormError message={state?.error} />
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${uid}-title`} className="text-sm font-bold">
          {t.name}
        </Label>
        <input id={`${uid}-title`} name="title" required maxLength={120} defaultValue={v?.title} placeholder={t.namePlaceholder} className={cn(control, "h-12")} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${uid}-start`} className="text-sm font-bold">
            {t.firstDay}
          </Label>
          <input id={`${uid}-start`} name="startDate" type="date" required min={trip ? undefined : today} defaultValue={v?.startDate} className={cn(control, "h-12")} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${uid}-end`} className="text-sm font-bold">
            {t.lastDay}
          </Label>
          <input id={`${uid}-end`} name="endDate" type="date" required min={trip ? undefined : today} defaultValue={v?.endDate} className={cn(control, "h-12")} />
        </div>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="pb-1 text-sm font-bold">{t.where}</legend>
        {[...groups].map(([country, list]) => (
          <div key={country} className="flex flex-col gap-2">
            <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{country}</p>
            <div className="flex flex-wrap gap-2">
              {list.map((d) => (
                <label
                  key={d.id}
                  className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-[0.9375rem] font-semibold has-checked:border-forest has-checked:bg-mint has-checked:text-forest has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
                >
                  <input type="checkbox" name="destinationIds" value={d.id} defaultChecked={v?.destinationIds.includes(String(d.id))} className="sr-only" />
                  {d.name}
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${uid}-notes`} className="text-sm font-bold">
          {t.notes}
        </Label>
        <textarea id={`${uid}-notes`} name="notes" rows={4} maxLength={5000} defaultValue={v?.notes} placeholder={t.notesPlaceholder} className={cn(control, "py-3")} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? m.common.saving : trip ? t.save : t.create}
        </Button>
        <Link href={trip ? `/trips/${trip.id}` : "/trips"} className={buttonVariants({ variant: "ghost", size: "lg" })}>
          {m.common.cancel}
        </Link>
      </div>
    </form>
  );
}
