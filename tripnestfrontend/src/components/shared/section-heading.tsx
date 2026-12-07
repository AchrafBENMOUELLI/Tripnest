import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

export function SectionHeading({
  title,
  description,
  href,
  linkLabel,
}: {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex max-w-2xl flex-col gap-2">
        <h2 className="text-2xl font-extrabold tracking-[-0.02em] sm:text-[2rem]">{title}</h2>
        {description && <p className="text-base text-muted-foreground">{description}</p>}
      </div>
      {href && (
        <Link href={href} className="flex items-center gap-1.5 text-[0.9375rem] font-semibold text-forest hover:underline">
          {linkLabel}
          <ArrowRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
