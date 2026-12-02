"use client";

import { useActionState, useId } from "react";
import { LoaderCircleIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { searchInWords } from "@/lib/actions/ai-search";

/** The "Describe it" tab of the home search: one sentence instead of filters. */
export function AiSearchForm() {
  const [state, action, pending] = useActionState(searchInWords, null);
  const id = useId();
  const help = pending
    ? "Reading your search. The first one can take a minute while the AI starts up."
    : "Read by a free AI model that runs on this computer. You can adjust the filters on the results page.";

  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <div className="flex min-w-64 flex-[4] flex-col gap-1 rounded-2xl border border-border px-4 py-2.5 focus-within:border-forest">
          <Label htmlFor={`${id}-query`} className="text-xs font-bold text-muted-foreground">
            Your trip, in your own words
          </Label>
          <input
            id={`${id}-query`}
            name="query"
            required
            minLength={3}
            maxLength={300}
            defaultValue={state?.query}
            disabled={pending}
            placeholder="A riad in Marrakech for 2 in May, under 1,500 MAD"
            aria-invalid={state?.error ? true : undefined}
            aria-describedby={`${id}-help`}
            className="h-7 w-full min-w-0 bg-transparent text-base font-medium outline-none placeholder:text-muted-foreground/70 disabled:opacity-60"
          />
        </div>
        <Button type="submit" size="lg" disabled={pending} className="h-auto min-h-16 flex-1 basis-32 rounded-2xl">
          {pending ? (
            <LoaderCircleIcon data-icon="inline-start" className="animate-spin" aria-hidden="true" />
          ) : (
            <SparklesIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {pending ? "Reading..." : "Search"}
        </Button>
      </div>
      <p id={`${id}-help`} role={state?.error ? "alert" : undefined} aria-live="polite" className="px-1 text-sm">
        {state?.error && !pending ? (
          <span className="text-destructive">{state.error}</span>
        ) : (
          <span className="text-muted-foreground">{help}</span>
        )}
      </p>
    </form>
  );
}
