"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon, SparklesIcon } from "lucide-react";
import { AiSearchForm } from "@/components/home/ai-search-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { guestOptions, SelectField } from "@/components/shared/select-field";
import { cn } from "@/lib/utils";
import type { ListingType } from "@/types";

/** Stays and Experiences search with fields; "Describe it" with one sentence read by the local AI. */
type Mode = ListingType | "WORDS";

const tabs: { value: Mode; label: string }[] = [
  { value: "STAY", label: "Stays" },
  { value: "EXPERIENCE", label: "Experiences" },
  { value: "WORDS", label: "Describe it" },
];

export function SearchForm({ className }: { className?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("STAY");
  const type: ListingType = mode === "EXPERIENCE" ? "EXPERIENCE" : "STAY";
  const [checkIn, setCheckIn] = useState("");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const params = new URLSearchParams({ type });
    const where = String(data.get("q") ?? "").trim();
    const guests = String(data.get("guests") ?? "");
    const checkIn = String(data.get("checkIn") ?? "");
    const checkOut = type === "STAY" ? String(data.get("checkOut") ?? "") : "";
    if (where) params.set("q", where);
    if (checkIn) params.set("checkIn", checkIn);
    if (checkIn && checkOut > checkIn) params.set("checkOut", checkOut);
    if (guests) params.set("guests", guests);
    router.push(`/listings?${params}`);
  }

  return (
    <div role="search" className={cn("flex flex-col gap-3 rounded-3xl bg-white p-4 shadow-[0_24px_60px_rgba(22,32,27,0.14)]", className)}>
      <div className="flex flex-wrap gap-1.5" aria-label="Search for">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={mode === tab.value}
            onClick={() => setMode(tab.value)}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition-colors",
              mode === tab.value ? "bg-mint text-forest" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {tab.value === "WORDS" && <SparklesIcon className="size-4" aria-hidden="true" />}
            {tab.label}
          </button>
        ))}
      </div>
      {mode === "WORDS" ? (
        <AiSearchForm />
      ) : (
        <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
          <div className="flex min-w-56 flex-[1.6] flex-col gap-1 rounded-2xl border border-border px-4 py-2.5 focus-within:border-forest">
            <Label htmlFor="search-q" className="text-xs font-bold text-muted-foreground">
              Where
            </Label>
            <Input
              id="search-q"
              name="q"
              placeholder="A country, a city or a place"
              className="h-7 border-0 p-0 text-base font-medium shadow-none focus-visible:ring-0"
            />
          </div>
          <div className="flex min-w-72 flex-[1.8] divide-x divide-border rounded-2xl border border-border focus-within:border-forest">
            <div className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-2.5">
              <Label htmlFor="search-checkin" className="text-xs font-bold text-muted-foreground">
                {type === "STAY" ? "Check-in" : "Date"}
              </Label>
              <input
                id="search-checkin"
                name="checkIn"
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="h-7 w-full min-w-0 bg-transparent text-base font-medium outline-none"
              />
            </div>
            {type === "STAY" && (
              <div className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-2.5">
                <Label htmlFor="search-checkout" className="text-xs font-bold text-muted-foreground">
                  Check-out
                </Label>
                <input
                  id="search-checkout"
                  name="checkOut"
                  type="date"
                  min={checkIn || undefined}
                  className="h-7 w-full min-w-0 bg-transparent text-base font-medium outline-none"
                />
              </div>
            )}
          </div>
          <div className="flex min-w-36 flex-1 flex-col gap-1 rounded-2xl border border-border px-4 py-2.5 focus-within:border-forest">
            <Label htmlFor="search-guests" className="text-xs font-bold text-muted-foreground">
              Guests
            </Label>
            <SelectField id="search-guests" name="guests" defaultValue="" options={guestOptions(10, "Any")} variant="bare" />
          </div>
          <Button type="submit" size="lg" className="h-auto min-h-16 flex-1 basis-32 rounded-2xl">
            <SearchIcon data-icon="inline-start" aria-hidden="true" />
            Search
          </Button>
        </form>
      )}
    </div>
  );
}
