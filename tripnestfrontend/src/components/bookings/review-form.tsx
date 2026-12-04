"use client";

import { useId, useState, useTransition } from "react";
import { CircleCheckIcon, StarIcon } from "lucide-react";
import { createReview } from "@/lib/actions/reviews";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { toast } from "@/components/shared/toaster";
import { cn } from "@/lib/utils";

/** "Leave a review" opens a small inline form: 1–5 stars (radio buttons) and a comment. */
export function ReviewForm({ listingId, title }: { listingId: number; title: string }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<false | "posted" | "held">(false);
  const [pending, startTransition] = useTransition();
  const m = useMessages();
  const t = m.reviewForm;
  const labels = t.labels;

  if (done) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm font-semibold text-forest">
        <CircleCheckIcon className="size-4 shrink-0" aria-hidden="true" /> {done === "held" ? t.held : t.thanks}
      </p>
    );
  }
  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <StarIcon data-icon="inline-start" aria-hidden="true" />
        {t.leave}
      </Button>
    );
  }

  return (
    <form
      className="flex w-full flex-col gap-3 rounded-2xl bg-muted/60 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const r = await createReview(listingId, rating, comment);
          if (r.ok) {
            setDone(r.held ? "held" : "posted");
            if (r.held) toast.info(t.held);
            else toast.success(t.thanks);
          }
          else setError(r.error);
        });
      }}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="pb-1 text-sm font-bold">{t.howWas(title)}</legend>
        <div className="flex items-center gap-1">
          {labels.map((label, i) => {
            const value = i + 1;
            return (
              <label key={value} className="cursor-pointer rounded-lg p-1.5 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
                <input type="radio" name={`${uid}-rating`} value={value} checked={rating === value} onChange={() => setRating(value)} className="sr-only" />
                <StarIcon className={cn("size-7", value <= rating ? "fill-sand-deep text-sand-deep" : "text-input")} aria-hidden="true" />
                <span className="sr-only">
                  {t.starLabel(value, label)}
                </span>
              </label>
            );
          })}
          <span className="ms-2 text-sm font-semibold text-muted-foreground" aria-hidden="true">
            {rating ? labels[rating - 1] : ""}
          </span>
        </div>
      </fieldset>
      <label htmlFor={`${uid}-comment`} className="text-sm font-bold">
        {t.yours}
      </label>
      <textarea
        id={`${uid}-comment`}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        maxLength={2000}
        placeholder={t.placeholder}
        className="rounded-xl border border-input bg-white px-4 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? t.posting : t.post}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {m.common.cancel}
        </Button>
      </div>
    </form>
  );
}
