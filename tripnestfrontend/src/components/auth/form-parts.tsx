"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** A labelled input sized for forms (44px+ touch target). */
export function Field({
  label,
  hint,
  ...props
}: React.ComponentProps<"input"> & { label: string; name: string; hint?: string }) {
  // useId: Next keeps visited pages mounted (hidden) for instant back navigation, so fixed ids would repeat.
  const autoId = useId();
  const id = props.id ?? `${autoId}-${props.name}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-sm font-bold">
        {label}
      </Label>
      <Input id={id} {...props} className="h-12 rounded-xl bg-white px-4 text-base md:text-base" aria-describedby={hint ? `${id}-hint` : undefined} />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm font-semibold text-danger">
      {message}
    </p>
  );
}
