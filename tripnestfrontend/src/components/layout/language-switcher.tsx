"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, LanguagesIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LANG_NAMES, LANGS } from "@/i18n/config";
import { setLanguage } from "@/i18n/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** English / Français / العربية. The choice is a cookie: the same URLs show the site in the new language. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const m = useMessages();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${m.common.language}: ${LANG_NAMES[m.lang]}`}
        disabled={pending}
        className={cn(
          "flex h-11 items-center gap-2 rounded-full px-3 text-[0.9375rem] font-semibold text-ink transition-colors hover:bg-muted data-popup-open:bg-muted disabled:opacity-60",
          className,
        )}
      >
        <LanguagesIcon className="size-[18px]" aria-hidden="true" />
        <span className="uppercase whitespace-nowrap">{m.lang}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-44 rounded-2xl p-2">
        {LANGS.map((lang) => (
          <DropdownMenuItem
            key={lang}
            lang={lang}
            onClick={() =>
              startTransition(async () => {
                await setLanguage(lang);
                // The action's own refresh is rendered in the old language: proxy.ts picked the
                // language from the cookie before the action changed it. Ask for the page again.
                router.refresh();
              })
            }
            className="justify-between rounded-lg px-3 py-2.5 text-[0.9375rem] font-semibold"
          >
            {LANG_NAMES[lang]}
            {lang === m.lang && <CheckIcon className="text-forest" aria-hidden="true" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
