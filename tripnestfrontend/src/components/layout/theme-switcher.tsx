"use client";

import { useSyncExternalStore } from "react";
import { CheckIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useMessages } from "@/i18n/client";
import { saveTheme, THEMES, themeFromCookies, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const icons = { light: SunIcon, dark: MoonIcon, system: MonitorIcon } satisfies Record<Theme, unknown>;

// The choice lives in a cookie the browser can read (lib/theme.ts); the switcher tells itself when it changes.
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const current = () => themeFromCookies(document.cookie);
/** The server can't know the choice (pages are pre-built): it draws the "device" icon, then the browser corrects it. */
const onServer = (): Theme => "system";

/** Light / Dark / Same as my device. Saved for a year; the page changes at once, without reloading. */
export function ThemeSwitcher({ className }: { className?: string }) {
  const m = useMessages();
  const theme = useSyncExternalStore(subscribe, current, onServer);
  const Icon = icons[theme];

  function choose(next: Theme) {
    saveTheme(next);
    listeners.forEach((fn) => fn());
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${m.common.theme}: ${m.common.themes[theme]}`}
        className={cn(
          "flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted data-popup-open:bg-muted",
          className,
        )}
      >
        <Icon className="size-[18px]" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-56 rounded-2xl p-2">
        {THEMES.map((option) => {
          const OptionIcon = icons[option];
          return (
            <DropdownMenuItem key={option} onClick={() => choose(option)} className="gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] font-semibold">
              <OptionIcon className="size-4 text-muted-foreground" aria-hidden="true" />
              <span className="flex-1">{m.common.themes[option]}</span>
              {option === theme && <CheckIcon className="text-forest" aria-hidden="true" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
