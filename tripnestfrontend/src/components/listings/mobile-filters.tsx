"use client";

import { useState } from "react";
import { SlidersHorizontalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useMessages } from "@/i18n/client";
import { FiltersForm, type FiltersFormProps } from "./filters-form";

/** On small screens the filters live in a bottom panel instead of the sidebar. */
export function MobileFilters({ activeCount, ...props }: Omit<FiltersFormProps, "idPrefix" | "onApplied"> & { activeCount: number }) {
  const [open, setOpen] = useState(false);
  const m = useMessages();
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" className="lg:hidden" />}>
        <SlidersHorizontalIcon data-icon="inline-start" aria-hidden="true" />
        {m.search.filters}
        {activeCount > 0 && (
          <span className="flex size-5 items-center justify-center rounded-full bg-brand text-xs text-on-brand">
            {activeCount}
            <span className="sr-only"> {m.search.activeSuffix}</span>
          </span>
        )}
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto rounded-t-3xl bg-paper p-6">
        <SheetTitle className="text-lg font-bold">{m.search.filters}</SheetTitle>
        <FiltersForm {...props} idPrefix="mobile" onApplied={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
