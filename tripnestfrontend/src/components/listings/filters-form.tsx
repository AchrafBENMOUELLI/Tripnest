"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { guestOptions, SelectField } from "@/components/shared/select-field";
import { useMessages } from "@/i18n/client";
import { listingsHref, type ListingFilters } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import type { Country, Destination } from "@/types";

export type FiltersFormProps = {
  filters: ListingFilters;
  countries: Country[];
  destinations: Destination[];
  /** Keeps ids unique when the form is rendered twice (sidebar + mobile panel). */
  idPrefix: string;
  /** Called after the search is applied (the mobile panel closes itself). */
  onApplied?: () => void;
  className?: string;
};

const fieldBox = "flex flex-col gap-1 rounded-2xl border border-border bg-white px-4 py-2.5 focus-within:border-forest";
const fieldLabel = "text-xs font-bold text-muted-foreground";
const bareControl = "h-7 w-full bg-transparent text-base font-medium outline-none";

export function FiltersForm({ filters, countries, destinations, idPrefix, onApplied, className }: FiltersFormProps) {
  const router = useRouter();
  const m = useMessages();
  const [country, setCountry] = useState(filters.country ?? "");
  const [destination, setDestination] = useState(filters.destination ?? "");
  const [checkIn, setCheckIn] = useState(filters.checkIn ?? "");
  const oneDay = filters.type === "EXPERIENCE"; // experiences happen on one day

  // Destinations of the chosen country only; with no country, every destination grouped by country.
  const visibleDestinations = country ? destinations.filter((d) => d.country.slug === country) : destinations;
  // A price only means something in one currency, so the price filter needs a country.
  const currency = countries.find((c) => c.slug === country)?.currency;
  const unit = filters.type === "EXPERIENCE" ? m.search.perPerson : filters.type === "STAY" ? m.search.perNight : m.search.perNightOrPerson;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim() || undefined;
    router.push(
      listingsHref(filters, {
        q: text("q"),
        country: country || undefined,
        destination: destination || undefined,
        checkIn: checkIn || undefined,
        checkOut: !oneDay && checkIn && text("checkOut") && text("checkOut")! > checkIn ? text("checkOut") : undefined,
        guests: text("guests"),
        minPrice: currency ? text("minPrice") : undefined,
        maxPrice: currency ? text("maxPrice") : undefined,
      }),
    );
    onApplied?.();
  }

  function onCountryChange(slug: string) {
    setCountry(slug);
    // A destination from another country would give no results.
    if (destination && !destinations.some((d) => d.slug === destination && d.country.slug === slug)) setDestination("");
  }

  const uid = useId(); // unique even if an earlier /listings page is still mounted (hidden)
  const id = (name: string) => `${idPrefix}${uid}-${name}`;

  return (
    <form onSubmit={onSubmit} role="search" aria-label={m.search.filterListings} className={cn("flex flex-col gap-3", className)}>
      <div className={fieldBox}>
        <Label htmlFor={id("q")} className={fieldLabel}>
          {m.search.whereOrWhat}
        </Label>
        <Input
          id={id("q")}
          name="q"
          defaultValue={filters.q}
          placeholder={m.search.wherePlaceholder}
          className="h-7 border-0 bg-transparent p-0 text-base font-medium shadow-none md:text-base focus-visible:ring-0"
        />
      </div>

      <div className={fieldBox}>
        <Label htmlFor={id("country")} className={fieldLabel}>
          {m.search.country}
        </Label>
        <SelectField
          id={id("country")}
          value={country}
          onValueChange={onCountryChange}
          options={[{ value: "", label: m.search.allCountries }, ...countries.map((c) => ({ value: c.slug, label: c.name }))]}
          variant="bare"
        />
      </div>

      <div className={fieldBox}>
        <Label htmlFor={id("destination")} className={fieldLabel}>
          {m.search.destination}
        </Label>
        <SelectField
          id={id("destination")}
          value={destination}
          onValueChange={setDestination}
          options={[
            { value: "", label: m.search.allDestinations },
            ...visibleDestinations.map((d) => ({ value: d.slug, label: d.name, group: d.country.name })),
          ]}
          variant="bare"
        />
      </div>

      {/* One date per row: side by side, the sidebar is too narrow to show a full date. */}
      <div className="grid gap-3">
        <div className={fieldBox}>
          <Label htmlFor={id("checkIn")} className={fieldLabel}>
            {oneDay ? m.booking.date : m.booking.checkIn}
          </Label>
          <input id={id("checkIn")} type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={bareControl} />
        </div>
        {!oneDay && (
          <div className={fieldBox}>
            <Label htmlFor={id("checkOut")} className={fieldLabel}>
              {m.booking.checkOut}
            </Label>
            <input id={id("checkOut")} name="checkOut" type="date" min={checkIn || undefined} defaultValue={filters.checkOut} className={bareControl} />
          </div>
        )}
      </div>

      <div className={fieldBox}>
        <Label htmlFor={id("guests")} className={fieldLabel}>
          {m.booking.guests}
        </Label>
        <SelectField id={id("guests")} name="guests" defaultValue={filters.guests ?? ""} options={guestOptions(10, m.search.any, m.booking.guestCount)} variant="bare" />
      </div>

      <fieldset className="flex flex-col gap-2 pt-1">
        <legend className="pb-2 text-sm font-bold">
          {m.search.price} {currency ? `(${currency}, ${unit})` : ""}
        </legend>
        {currency ? (
          <div className="grid grid-cols-2 gap-2">
            <div className={fieldBox}>
              <Label htmlFor={id("minPrice")} className={fieldLabel}>
                {m.search.min}
              </Label>
              <input
                id={id("minPrice")}
                name="minPrice"
                type="number"
                min={0}
                inputMode="numeric"
                defaultValue={filters.minPrice}
                placeholder="0"
                className={bareControl}
              />
            </div>
            <div className={fieldBox}>
              <Label htmlFor={id("maxPrice")} className={fieldLabel}>
                {m.search.max}
              </Label>
              <input
                id={id("maxPrice")}
                name="maxPrice"
                type="number"
                min={0}
                inputMode="numeric"
                defaultValue={filters.maxPrice}
                placeholder={m.search.any}
                className={bareControl}
              />
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{m.search.priceNeedsCountry}</p>
        )}
      </fieldset>

      <Button type="submit" size="lg" className="mt-2">
        {m.search.showResults}
      </Button>
    </form>
  );
}
