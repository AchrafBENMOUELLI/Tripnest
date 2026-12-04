import { Photo } from "@/components/shared/photo";
import { getMessages } from "@/i18n/server";
import { cn } from "@/lib/utils";

type GalleryProps = {
  title: string;
  images: string[];
  seed: number;
  kind: "stay" | "experience";
};

/**
 * One large photo plus up to four smaller ones (from md up). Phones show the main photo only.
 * Listings without photos get two extra placeholder tiles so the layout keeps its shape.
 */
export async function ListingGallery({ title, images, seed, kind }: GalleryProps) {
  const t = (await getMessages()).home;
  const [main, ...rest] = images;
  const tiles: (string | undefined)[] = images.length === 0 ? [undefined, undefined] : rest.slice(0, 4);
  return (
    <div className="grid gap-2 md:h-[460px] md:grid-cols-4 md:grid-rows-2">
      <Photo
        src={main}
        alt={title}
        seed={seed}
        kind={kind}
        className={cn(
          "aspect-[4/3] rounded-3xl md:aspect-auto md:row-span-2",
          tiles.length === 0 ? "md:col-span-4" : "md:col-span-2 md:rounded-e-lg",
        )}
      />
      {tiles.map((src, i) => {
        const isLast = i === tiles.length - 1;
        // Fill the right half: 1 tile = whole half, 2 = one row each, 3 = last one spans the row, 4 = 2×2.
        const span =
          tiles.length === 1 ? "md:col-span-2 md:row-span-2" : tiles.length === 2 || (tiles.length === 3 && isLast) ? "md:col-span-2" : "";
        return (
          <Photo
            key={i}
            src={src}
            alt={t.photoN(title, i + 2)}
            seed={seed + i + 1}
            kind={kind}
            className={cn("hidden rounded-lg md:block", span, isLast && "md:rounded-ee-3xl", i === (tiles.length > 2 ? 1 : 0) && "md:rounded-se-3xl")}
          />
        );
      })}
    </div>
  );
}
