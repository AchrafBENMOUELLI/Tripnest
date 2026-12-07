"use client";

import { useId, useRef, useState, useTransition } from "react";
import { ImagePlusIcon, LinkIcon, StarIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { toast } from "@/components/shared/toaster";
import { uploadPhoto } from "@/lib/actions/uploads";
import { cn } from "@/lib/utils";

/**
 * A listing's photos: upload from the computer (saved by the API) or paste links.
 * Sent with the form as one hidden "imageUrls" field, one link per line, the cover first.
 */
export function PhotoField({ initial, invalid, describedBy }: { initial: string[]; invalid?: boolean; describedBy?: string }) {
  const m = useMessages();
  const t = m.listingForm;
  const [photos, setPhotos] = useState(initial);
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const uid = useId();

  function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const chosen = Array.from(files).slice(0, Math.max(20 - photos.length, 0));
    startTransition(async () => {
      let uploaded = 0;
      for (const file of chosen) {
        const data = new FormData();
        data.set("file", file);
        const result = await uploadPhoto(data);
        if (result.ok) {
          setPhotos((current) => [...current, result.url]);
          uploaded++;
        } else setError(result.error);
      }
      if (uploaded > 0) toast.success(m.toasts.photoUploaded);
      if (fileInput.current) fileInput.current.value = "";
    });
  }

  function addLink() {
    const url = link.trim();
    if (!url) return;
    setPhotos((current) => [...current, url]);
    setLink("");
  }

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name="imageUrls" value={photos.join("\n")} />

      {photos.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">{t.noPhotos}</p>
      ) : (
        <ul className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${invalid ? "rounded-2xl ring-2 ring-danger ring-offset-2" : ""}`} aria-describedby={describedBy}>
          {photos.map((url, i) => (
            <li key={`${url}-${i}`} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element -- photos from any host or the API */}
              <img src={url} alt="" className="size-full object-cover" />
              {i === 0 ? (
                <span className="absolute start-2 top-2 rounded-full bg-card/95 px-2.5 py-1 text-xs font-bold text-forest">{t.cover}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPhotos((p) => [url, ...p.filter((_, j) => j !== i)])}
                  aria-label={t.makeCover}
                  title={t.makeCover}
                  className="absolute start-2 top-2 flex size-8 items-center justify-center rounded-full bg-card/95 text-ink shadow-sm hover:text-forest"
                >
                  <StarIcon className="size-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                aria-label={t.removePhoto(i + 1)}
                className="absolute end-2 top-2 flex size-8 items-center justify-center rounded-full bg-card/95 text-ink shadow-sm hover:text-danger"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInput}
          id={`${uid}-files`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          onChange={(e) => onFiles(e.target.files)}
        />
        <Button type="button" variant="outline" disabled={pending || photos.length >= 20} onClick={() => fileInput.current?.click()}>
          <ImagePlusIcon data-icon="inline-start" aria-hidden="true" />
          {pending ? t.uploading : t.uploadPhotos}
        </Button>
        <div className="flex min-w-[min(16rem,100%)] flex-1 items-center gap-2">
          <label htmlFor={`${uid}-link`} className="sr-only">
            {t.addLink}
          </label>
          <div className="relative flex-1">
            <LinkIcon className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id={`${uid}-link`}
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLink();
                }
              }}
              placeholder={t.addLink}
              className="h-11 w-full rounded-xl border border-input bg-card ps-9 pe-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
          <Button type="button" variant="ghost" onClick={addLink} disabled={!link.trim()}>
            {t.add}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className={cn("rounded-xl bg-danger-bg px-3 py-2 text-sm font-semibold text-danger")}>
          {error}
        </p>
      )}
    </div>
  );
}
