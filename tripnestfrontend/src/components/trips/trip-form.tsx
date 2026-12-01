"use client";

import { useActionState, useId } from "react";
import Link from "next/link";
import { FormError } from "@/components/auth/form-parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createTrip } from "@/lib/actions/trips";
import { cn } from "@/lib/utils";
import type { Destination } from "@/types";

const control =
  "w-full rounded-xl border border-input bg-white px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function TripForm({ destinations }: { destinations: Destination[] }) {
  const [state, action, pending] = useActionState(createTrip, undefined);
  const uid = useId();
  const v = state?.values;
  const groups = Map.groupBy(destinations, (d) => d.country.name);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} className="flex flex-col gap-6 rounded-3xl border border-border bg-white p-5 sm:p-7">
      <FormError message={state?.error} />
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${uid}-title`} className="text-sm font-bold">
          Trip name
        </Label>
        <input id={`${uid}-title`} name="title" required maxLength={120} defaultValue={v?.title} placeholder="Summer on the coast" className={cn(control, "h-12")} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${uid}-start`} className="text-sm font-bold">
            First day
          </Label>
          <input id={`${uid}-start`} name="startDate" type="date" required min={today} defaultValue={v?.startDate} className={cn(control, "h-12")} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${uid}-end`} className="text-sm font-bold">
            Last day
          </Label>
          <input id={`${uid}-end`} name="endDate" type="date" required min={today} defaultValue={v?.endDate} className={cn(control, "h-12")} />
        </div>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="pb-1 text-sm font-bold">Where are you going? (optional)</legend>
        {[...groups].map(([country, list]) => (
          <div key={country} className="flex flex-col gap-2">
            <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{country}</p>
            <div className="flex flex-wrap gap-2">
              {list.map((d) => (
                <label
                  key={d.id}
                  className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-[15px] font-semibold has-checked:border-forest has-checked:bg-mint has-checked:text-forest has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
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
          Notes (optional)
        </Label>
        <textarea id={`${uid}-notes`} name="notes" rows={4} maxLength={5000} defaultValue={v?.notes} placeholder="Ideas, people to meet, things to pack..." className={cn(control, "py-3")} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Creating..." : "Create trip"}
        </Button>
        <Link href="/trips" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
