import { BedDoubleIcon, CompassIcon, MapPinIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = ["bg-mint", "bg-sand", "bg-(--tone-sky)", "bg-(--tone-clay)"] as const;
const icons = { stay: BedDoubleIcon, experience: CompassIcon, place: MapPinIcon } as const;

type PhotoProps = {
  src?: string | null;
  alt: string;
  /** Picks the placeholder's color, so neighbouring cards differ. */
  seed?: number;
  kind?: keyof typeof icons;
  className?: string;
  /** Small thumbnails: the placeholder shows only the icon (the arch needs room). */
  compact?: boolean;
  children?: React.ReactNode;
};

/**
 * A listing / destination photo. Seed data has no images yet, so without a src
 * it draws a calm branded placeholder (tone + arch + icon) instead of a broken image.
 */
export function Photo({ src, alt, seed = 0, kind = "place", className, compact = false, children }: PhotoProps) {
  const Icon = icons[kind];
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {src ? (
        // Images come from any host providers use, so a plain <img> rather than next/image remote config.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="size-full object-cover" loading="lazy" />
      ) : (
        <div role="img" aria-label={alt} className={cn("flex size-full items-center justify-center", tones[seed % tones.length])}>
          {compact ? (
            <Icon className="size-5 text-forest/50" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <div className="flex h-1/2 w-1/3 min-w-16 items-center justify-center rounded-t-full border-2 border-forest/15 text-forest/40">
              <Icon className="size-8" strokeWidth={1.5} aria-hidden="true" />
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
