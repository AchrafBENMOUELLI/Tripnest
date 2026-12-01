"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { ListingType } from "@/types";

const tabs: { value: ListingType; label: string }[] = [
  { value: "STAY", label: "Stays" },
  { value: "EXPERIENCE", label: "Experiences" },
];

export function SearchForm({ className }: { className?: string }) {
  const router = useRouter();
  const [type, setType] = useState<ListingType>("STAY");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const params = new URLSearchParams({ type });
    const where = String(data.get("q") ?? "").trim();
    const guests = String(data.get("guests") ?? "");
    if (where) params.set("q", where);
    if (guests) params.set("guests", guests);
    router.push(`/listings?${params}`);
  }

  return (
    <form
      onSubmit={onSubmit}
      role="search"
      className={cn("flex flex-col gap-3 rounded-3xl bg-white p-4 shadow-[0_24px_60px_rgba(22,32,27,0.14)]", className)}
    >
      <div className="flex gap-1.5" aria-label="Search for">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={type === tab.value}
            onClick={() => setType(tab.value)}
            className={cn(
              "h-11 rounded-xl px-4 text-sm font-bold transition-colors",
              type === tab.value ? "bg-mint text-forest" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="flex min-w-56 flex-[2] flex-col gap-1 rounded-2xl border border-border px-4 py-2.5 focus-within:border-forest">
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
        <div className="flex min-w-36 flex-1 flex-col gap-1 rounded-2xl border border-border px-4 py-2.5 focus-within:border-forest">
          <Label htmlFor="search-guests" className="text-xs font-bold text-muted-foreground">
            Guests
          </Label>
          <select
            id="search-guests"
            name="guests"
            defaultValue=""
            className="h-7 bg-transparent text-base font-medium outline-none"
          >
            <option value="">Any</option>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "guest" : "guests"}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" size="lg" className="h-auto min-h-16 flex-1 basis-32 rounded-2xl">
          <SearchIcon data-icon="inline-start" aria-hidden="true" />
          Search
        </Button>
      </div>
    </form>
  );
}
