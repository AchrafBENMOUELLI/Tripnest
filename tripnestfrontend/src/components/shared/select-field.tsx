"use client";

import { useState } from "react";
import { useMessages } from "@/i18n/client";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectOption = {
  value: string;
  label: string;
  /** Options with the same group are listed under that heading (e.g. destinations by country). */
  group?: string;
  disabled?: boolean;
};

type SelectFieldProps = {
  options: SelectOption[];
  /** Controlled value ("" = the empty option, e.g. "Any"). */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Submitted with the form under this name, like a native <select>. */
  name?: string;
  /** Put on the trigger, so <Label htmlFor={id}> names it. */
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  /**
   * "field": a bordered 48px control, like the inputs in forms.
   * "bare": no border, for the labelled boxes of the search and filter panels.
   * "compact": a small bordered control for tables and toolbars.
   */
  variant?: "field" | "bare" | "compact";
  className?: string;
};

const triggerStyles = {
  field:
    "h-12 w-full rounded-xl border border-input bg-card px-4 text-base hover:border-forest/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
  bare: "h-7 w-full rounded-md bg-transparent text-base font-medium focus-visible:ring-3 focus-visible:ring-ring/50",
  compact:
    "h-9 min-w-32 rounded-xl border border-input bg-card px-3 text-sm font-semibold hover:border-forest/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
};

// Base UI reads an empty string as "nothing selected", which would hide choices like "Any":
// inside the dropdown the empty choice uses this stand-in, and "" is what the form receives.
const EMPTY = "__empty__";
const toInner = (v: string) => (v === "" ? EMPTY : v);
const toOuter = (v: string) => (v === EMPTY ? "" : v);

/** TripNest's dropdown: shadcn/Base UI Select with the brand's sizes, grouping and a real form value. */
export function SelectField({
  options,
  value,
  defaultValue,
  onValueChange,
  name,
  id,
  placeholder,
  disabled,
  required,
  variant = "field",
  className,
  ...aria
}: SelectFieldProps) {
  // Uncontrolled use (defaultValue) still needs the current value, for the hidden form field.
  const choose = useMessages().common.choose;
  const [ownValue, setOwnValue] = useState(defaultValue ?? "");
  const current = value ?? ownValue;

  // Base UI shows the selected item's label in the trigger from this map.
  const items = Object.fromEntries(options.map((o) => [toInner(o.value), o.label]));
  // A value that isn't one of the options shows the placeholder.
  const selected = toInner(current) in items ? toInner(current) : null;
  const groups = new Map<string | undefined, SelectOption[]>();
  for (const option of options) groups.set(option.group, [...(groups.get(option.group) ?? []), option]);

  return (
    <>
      {name && <input type="hidden" name={name} value={current} />}
      <SelectPrimitive.Root
        items={items}
        value={selected}
        onValueChange={(v) => {
          const next = toOuter((v as string | null) ?? "");
          setOwnValue(next);
          onValueChange?.(next);
        }}
        disabled={disabled}
        required={required}
      >
        <SelectPrimitive.Trigger
          id={id}
          {...aria}
          className={cn(
            "flex items-center justify-between gap-2 text-start whitespace-nowrap text-ink outline-none transition-colors select-none disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive data-placeholder:text-muted-foreground",
            triggerStyles[variant],
            className,
          )}
        >
          <SelectPrimitive.Value placeholder={placeholder ?? choose} className="min-w-0 flex-1 truncate" />
          <SelectPrimitive.Icon render={<ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />} />
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Positioner sideOffset={6} alignItemWithTrigger={false} className="isolate z-50">
            <SelectPrimitive.Popup
              className={cn(
                "max-h-[min(var(--available-height),22rem)] min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-2xl bg-card p-1.5 text-ink shadow-[0_18px_50px_rgba(22,32,27,0.16)] ring-1 ring-border outline-none",
                "duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none",
              )}
            >
              <SelectPrimitive.List>
                {[...groups].map(([group, list]) => {
                  const rows = list.map((option) => (
                    <SelectPrimitive.Item
                      key={option.value}
                      value={toInner(option.value)}
                      disabled={option.disabled}
                      className="relative flex min-h-10 cursor-default items-center rounded-xl py-2 pe-9 ps-3 text-[0.9375rem] outline-none select-none data-disabled:opacity-50 data-highlighted:bg-mint data-highlighted:text-forest data-selected:font-semibold"
                    >
                      <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                      <SelectPrimitive.ItemIndicator className="absolute end-3 flex text-forest">
                        <CheckIcon className="size-4" aria-hidden="true" />
                      </SelectPrimitive.ItemIndicator>
                    </SelectPrimitive.Item>
                  ));
                  return group ? (
                    <SelectPrimitive.Group key={group} className="pt-1 first:pt-0">
                      <SelectPrimitive.GroupLabel className="px-3 pt-2 pb-1 text-xs font-bold text-muted-foreground">
                        {group}
                      </SelectPrimitive.GroupLabel>
                      {rows}
                    </SelectPrimitive.Group>
                  ) : (
                    rows
                  );
                })}
              </SelectPrimitive.List>
            </SelectPrimitive.Popup>
          </SelectPrimitive.Positioner>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </>
  );
}

/** "1 guest", "2 guests"... up to max, optionally after an empty choice like "Any". */
export function guestOptions(
  max: number,
  emptyLabel?: string,
  label: (n: number) => string = (n) => `${n} ${n === 1 ? "guest" : "guests"}`,
): SelectOption[] {
  const counts = Array.from({ length: max }, (_, i) => ({ value: String(i + 1), label: label(i + 1) }));
  return emptyLabel ? [{ value: "", label: emptyLabel }, ...counts] : counts;
}
