"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** One column per month. Texts come formatted from the server (the browser's ICU can differ). */
export interface EarningsBar {
  /** "Jan", and "J" for narrow screens. */
  short: string;
  narrow: string;
  /** "January 2026" */
  long: string;
  /** Kept that month (can be below 0 when refunds outweigh payments). */
  value: number;
  paid: string;
  refunded: string;
  kept: string;
}

export interface EarningsChartProps {
  caption: string;
  bars: EarningsBar[];
  /** Axis, from chartScale(): ticks with their labels. */
  bottom: number;
  top: number;
  ticks: { value: number; label: string }[];
  labels: { paid: string; refunded: string; kept: string };
}

const HEIGHT = 200; // px, the plot area

/**
 * What the host kept each month: one series, so one color (chart-1) and no legend; the caption names it.
 * Columns grow from 0 (down for a month with more refunds than payments). Hover or focus shows the
 * month's three amounts; the month table under the chart has the same numbers.
 */
export function EarningsChart({ caption, bars, bottom, top, ticks, labels }: EarningsChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const y = (v: number) => ((v - bottom) / (top - bottom)) * HEIGHT; // px from the plot's bottom
  const zero = y(0);
  const best = bars.reduce((b, bar, i) => (bar.value > (bars[b]?.value ?? 0) ? i : b), -1);

  return (
    <figure className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <figcaption className="font-bold">{caption}</figcaption>
      <div className="flex gap-3">
        {/* Value axis, on the start side */}
        <div className="relative w-12 shrink-0 text-end text-xs tabular-nums text-muted-foreground" style={{ height: HEIGHT }} aria-hidden="true">
          {ticks.map((t) => (
            // bottom puts the label's lower edge on the line; translate-y-1/2 centers it there
            <span key={t.value} className="absolute end-0 translate-y-1/2 leading-none" style={{ bottom: y(t.value) }}>
              {t.label}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Gridlines: hairline, solid, recessive; 0 slightly stronger */}
          <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: HEIGHT }} aria-hidden="true">
            {ticks.map((t) => (
              <div
                key={t.value}
                className={cn("absolute inset-x-0 h-px", t.value === 0 ? "bg-muted-foreground/40" : "bg-border")}
                style={{ bottom: y(t.value) }}
              />
            ))}
          </div>

          <ul className="relative flex" style={{ height: HEIGHT }} onMouseLeave={() => setActive(null)}>
            {bars.map((bar, i) => {
              const h = Math.abs(y(bar.value) - zero);
              const up = bar.value >= 0;
              // Beside the column, inside the plot, on the side with room (logical: flips in Arabic)
              const side = i < bars.length / 2 ? "start-full ms-1" : "end-full me-1";
              return (
                <li key={bar.long} className="relative flex-1">
                  {/* The whole column is the hit target, bigger than the mark */}
                  <button
                    type="button"
                    className="absolute inset-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`${bar.long}: ${labels.kept} ${bar.kept}, ${labels.paid} ${bar.paid}, ${labels.refunded} ${bar.refunded}`}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                  />
                  {h > 0 && (
                    <div
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute start-1/2 w-[min(24px,70%)] -translate-x-1/2 bg-chart-1 rtl:translate-x-1/2",
                        up ? "rounded-t-[4px]" : "rounded-b-[4px]",
                        active !== null && active !== i && "opacity-55",
                      )}
                      style={up ? { bottom: zero, height: Math.max(h, 2) } : { top: HEIGHT - zero, height: Math.max(h, 2) }}
                    />
                  )}
                  {/* One direct label: the best month's value, on its cap */}
                  {i === best && active === null && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute start-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-semibold tabular-nums rtl:translate-x-1/2"
                      style={{ bottom: zero + h + 4 }}
                    >
                      {bar.kept}
                    </span>
                  )}
                  {active === i && (
                    <div
                      role="presentation"
                      className={cn(
                        "pointer-events-none absolute top-0 z-10 flex w-max flex-col gap-0.5 rounded-xl border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md",
                        side,
                      )}
                    >
                      <span className="font-bold">{bar.long}</span>
                      <span className="flex justify-between gap-4">
                        <span className="text-muted-foreground">{labels.paid}</span>
                        <span className="tabular-nums">{bar.paid}</span>
                      </span>
                      <span className="flex justify-between gap-4">
                        <span className="text-muted-foreground">{labels.refunded}</span>
                        <span className="tabular-nums">{bar.refunded}</span>
                      </span>
                      <span className="flex justify-between gap-4 font-semibold">
                        <span>{labels.kept}</span>
                        <span className="tabular-nums">{bar.kept}</span>
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Months */}
          <ul className="mt-2 flex text-xs text-muted-foreground" aria-hidden="true">
            {bars.map((bar) => (
              <li key={bar.long} className="flex-1 text-center">
                <span className="hidden sm:inline">{bar.short}</span>
                <span className="sm:hidden">{bar.narrow}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}
