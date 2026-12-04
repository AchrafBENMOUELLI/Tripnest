"use client";

import { useState } from "react";
import { MapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { ListingsMap, type MapPoint } from "./leaflet-map";

/** The search results on a map, above the grid. Hidden with one click (the choice lasts for the visit). */
export function ResultsMap({ points, missing }: { points: MapPoint[]; missing: number }) {
  const m = useMessages();
  const [open, setOpen] = useState(true);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {points.length === 0 ? m.map.noneOnMap : missing > 0 ? m.map.notOnMap(missing) : null}
        </p>
        {points.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <MapIcon data-icon="inline-start" aria-hidden="true" />
            {open ? m.map.hideMap : m.map.showMap}
          </Button>
        )}
      </div>
      {open && points.length > 0 && <ListingsMap points={points} className="h-72 sm:h-96" />}
    </div>
  );
}
