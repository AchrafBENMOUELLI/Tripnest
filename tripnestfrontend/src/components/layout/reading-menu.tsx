"use client";

import { useSyncExternalStore } from "react";
import { AccessibilityIcon, RotateCcwIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMessages } from "@/i18n/client";
import {
  DEFAULT_READING,
  isDefaultReading,
  readingFromCookies,
  readingToCookie,
  saveReading,
  TEXT_SIZES,
  type Reading,
  type TextSize,
} from "@/lib/reading";
import { cn } from "@/lib/utils";

// The settings live in a cookie the browser can read (lib/reading.ts); the menus tell each other when it changes.
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
// A string snapshot: useSyncExternalStore compares with Object.is, a new object each time would loop.
const current = () => readingToCookie(readingFromCookies(document.cookie));
/** The server can't know the settings (pages are pre-built): it draws the normal menu, the browser corrects it. */
const onServer = () => "";

const item = "gap-3 rounded-lg py-2.5 ps-3 text-[0.9375rem] font-semibold";

/**
 * Text size, wider spacing and an easy-to-read font. Saved for a year; the page changes at once and
 * the menu stays open, so people see the effect while choosing.
 */
export function ReadingMenu({ className }: Readonly<{ className?: string }>) {
  const m = useMessages();
  const reading = readingFromCookies(`tn_reading=${useSyncExternalStore(subscribe, current, onServer)}`);
  const changed = !isDefaultReading(reading);

  function update(next: Partial<Reading>) {
    saveReading({ ...reading, ...next });
    listeners.forEach((fn) => fn());
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={changed ? `${m.common.reading}: ${m.common.readingOn}` : m.common.reading}
        className={cn(
          "relative flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted data-popup-open:bg-muted",
          className,
        )}
      >
        <AccessibilityIcon className="size-[18px]" aria-hidden="true" />
        {/* A dot says settings are on, so people find their way back to "normal" */}
        {changed && <span className="absolute end-2 top-2 size-2 rounded-full bg-forest" aria-hidden="true" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-2xl p-2">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-3 pt-1.5 text-sm">{m.common.textSize}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={reading.text} onValueChange={(text: TextSize) => update({ text })}>
            {TEXT_SIZES.map((size) => (
              <DropdownMenuRadioItem key={size} value={size} closeOnClick={false} className={item}>
                <span aria-hidden="true" className={cn("w-5 text-center font-bold", { normal: "text-sm", large: "text-base", xlarge: "text-lg" }[size])}>
                  A
                </span>
                {m.common.textSizes[size]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={reading.spacing} onCheckedChange={(spacing) => update({ spacing })} closeOnClick={false} className={item}>
          {m.common.wideSpacing}
        </DropdownMenuCheckboxItem>
        {/* The font has no Arabic letters: Arabic pages keep their own, already readable, font */}
        {m.lang !== "ar" && (
          <DropdownMenuCheckboxItem checked={reading.font} onCheckedChange={(font) => update({ font })} closeOnClick={false} className={item}>
            {m.common.readableFont}
          </DropdownMenuCheckboxItem>
        )}
        <DropdownMenuSeparator />
        {/* Always there (disabled when nothing changed): disappearing would drop the keyboard focus */}
        <DropdownMenuItem disabled={!changed} onClick={() => update(DEFAULT_READING)} closeOnClick={false} className={item}>
          <RotateCcwIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          {m.common.readingReset}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
