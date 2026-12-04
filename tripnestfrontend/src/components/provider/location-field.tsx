"use client";

import { useState } from "react";
import { MapPinOffIcon } from "lucide-react";
import { LocationPicker } from "@/components/map/leaflet-map";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";

// Where the map opens before a pin is set: the listing's country.
const COUNTRY_CENTERS: Record<string, [number, number]> = { TN: [35.2, 10.1], MA: [31.7, -7.5] };

/** Pick the listing's place on a map. Sent with the form as hidden latitude / longitude fields ("" = none). */
export function LocationField({
  initial,
  countryCode,
}: {
  initial: { latitude: number; longitude: number } | null;
  countryCode?: string;
}) {
  const m = useMessages();
  const [point, setPoint] = useState(initial);
  const [version, setVersion] = useState(0); // remounts the map after "Remove the pin"
  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name="latitude" value={point?.latitude ?? ""} />
      <input type="hidden" name="longitude" value={point?.longitude ?? ""} />
      <LocationPicker
        // Without a pin, the map follows the chosen destination's country.
        key={point ? `pin-${version}` : `${countryCode ?? "any"}-${version}`}
        value={point}
        onChange={setPoint}
        center={COUNTRY_CENTERS[countryCode ?? ""] ?? [33, 5]}
        className="h-72"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {point ? m.listingForm.pinAt(point.latitude, point.longitude) : m.listingForm.noPin}
        </p>
        {point && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setPoint(null);
              setVersion((v) => v + 1);
            }}
          >
            <MapPinOffIcon data-icon="inline-start" aria-hidden="true" />
            {m.listingForm.removePin}
          </Button>
        )}
      </div>
    </div>
  );
}
