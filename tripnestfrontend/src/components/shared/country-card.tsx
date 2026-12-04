import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { getMessages } from "@/i18n/server";
import type { CountryWithCount } from "@/types";

/** Compact on purpose: the list of countries will grow, so these sit in a wrapping grid. */
export async function CountryCard({ country }: { country: CountryWithCount }) {
  const n = country._count.destinations;
  const t = (await getMessages()).home;
  return (
    <Link
      href={`/destinations?country=${country.slug}`}
      className="group flex items-center gap-4 rounded-2xl border border-border bg-white p-4 transition-colors hover:border-forest/40 hover:bg-mint/40"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mint text-sm font-extrabold tracking-wide text-forest">
        {country.code}
      </span>
      <span className="flex flex-1 flex-col">
        <span className="font-bold">{country.name}</span>
        <span className="text-sm text-muted-foreground">
          {t.destinationCount(n)} · {t.pricesIn(country.currency)}
        </span>
      </span>
      <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
    </Link>
  );
}
