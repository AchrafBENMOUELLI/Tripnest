"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** A pin: a listing with its price as the label, opened on click. */
export type MapPoint = { id: number; title: string; latitude: number; longitude: number; label: string; href: string };

// OpenStreetMap's own tiles: free, no key, the attribution must stay visible.
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * Leaflet only runs in the browser (it reads `window` when loaded), so it's imported in the effect.
 * Calls draw(L, map) unless the effect was cleaned up meanwhile (React runs effects twice in development:
 * two maps on one element would throw). Returns the cleanup.
 */
function withMap(element: HTMLElement, draw: (L: typeof import("leaflet"), map: LeafletMap) => void) {
  let map: LeafletMap | undefined;
  let cancelled = false;
  void import("leaflet").then((L) => {
    if (cancelled) return;
    map = L.map(element, { scrollWheelZoom: false });
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    draw(L, map);
  });
  return () => {
    cancelled = true;
    map?.remove();
  };
}

const pinIcon = (L: typeof import("leaflet"), label: string, active = false) =>
  L.divIcon({ className: cn("tn-pin", active && "tn-pin-active"), html: `<span>${escapeHtml(label)}</span>`, iconSize: [0, 0] });

/** Listings on a map, each pin showing its price. Clicking a pin opens the listing. */
export function ListingsMap({ points, className }: { points: MapPoint[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const m = useMessages();
  const key = JSON.stringify(points);

  useEffect(() => {
    return withMap(ref.current!, (L, created) => {
      for (const p of points) {
        L.marker([p.latitude, p.longitude], { icon: pinIcon(L, p.label), title: m.map.open(p.title), riseOnHover: true })
          .on("click", () => router.push(p.href))
          .on("keypress", (e) => (e.originalEvent as KeyboardEvent).key === "Enter" && router.push(p.href))
          .addTo(created);
      }
      if (points.length === 1) created.setView([points[0].latitude, points[0].longitude], 13);
      else created.fitBounds(L.latLngBounds(points.map((p) => [p.latitude, p.longitude])), { padding: [48, 48], maxZoom: 13 });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `points`
  }, [key]);

  // Maps stay left-to-right in Arabic pages (Leaflet positions tiles with left/top).
  return <div ref={ref} dir="ltr" role="region" aria-label={m.map.label} className={cn("z-0 overflow-hidden rounded-3xl bg-muted", className)} />;
}

/** One place, for the listing page. */
export function PlaceMap({ latitude, longitude, label, className }: { latitude: number; longitude: number; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const m = useMessages();

  useEffect(() => {
    return withMap(ref.current!, (L, created) => {
      created.setView([latitude, longitude], 14);
      L.marker([latitude, longitude], { icon: pinIcon(L, label, true), keyboard: false }).addTo(created);
    });
  }, [latitude, longitude, label]);

  return <div ref={ref} dir="ltr" role="region" aria-label={m.map.label} className={cn("z-0 overflow-hidden rounded-3xl bg-muted", className)} />;
}

/** For hosts: click (or drag the pin) to set where the listing is. */
export function LocationPicker({
  value,
  onChange,
  center,
  className,
}: {
  value: { latitude: number; longitude: number } | null;
  onChange: (point: { latitude: number; longitude: number }) => void;
  /** Where to look when nothing is set yet. */
  center: [number, number];
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const marker = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const m = useMessages();
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const cleanup = withMap(ref.current!, (L, created) => {
      const start = value ? ([value.latitude, value.longitude] as [number, number]) : center;
      created.setView(start, value ? 15 : 11);
      const place = (lat: number, lng: number) => {
        const point = { latitude: Math.round(lat * 1e6) / 1e6, longitude: Math.round(lng * 1e6) / 1e6 };
        onChangeRef.current(point);
        return point;
      };
      const icon = pinIcon(L, "●", true);
      const put = (lat: number, lng: number) => {
        if (marker.current) marker.current.setLatLng([lat, lng]);
        else {
          marker.current = L.marker([lat, lng], { icon, draggable: true })
            .on("dragend", (e) => {
              const p = (e.target as Marker).getLatLng();
              place(p.lat, p.lng);
            })
            .addTo(created);
        }
      };
      if (value) put(value.latitude, value.longitude);
      created.on("click", (e) => {
        put(e.latlng.lat, e.latlng.lng);
        place(e.latlng.lat, e.latlng.lng);
      });
    });
    return () => {
      marker.current = null;
      cleanup();
    };
    // The map is created once; later value changes come from the map itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      dir="ltr"
      role="application"
      aria-label={m.map.label}
      className={cn("z-0 cursor-crosshair overflow-hidden rounded-2xl border border-input bg-muted", className)}
    />
  );
}
