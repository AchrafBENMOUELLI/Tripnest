"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { toast } from "@/components/shared/toaster";
import { deleteReply, saveReply } from "@/lib/actions/reviews";

/** The host's public answer to one review: write, update or delete it. */
export function ReplyForm({ reviewId, listingId, initial }: { reviewId: number; listingId: number; initial: string | null }) {
  const m = useMessages();
  const t = m.hostReviews;
  const uid = useId();
  const [text, setText] = useState(initial ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(done);
      else setError(result.error);
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveReply(reviewId, listingId, text), t.published);
      }}
      className="flex flex-col gap-2"
    >
      <label htmlFor={`${uid}-reply`} className="text-sm font-bold">
        {t.yourReply}
      </label>
      <textarea
        id={`${uid}-reply`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={1000}
        placeholder={t.replyPlaceholder}
        className="w-full rounded-xl border border-input bg-card px-4 py-3 text-[0.9375rem] leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={pending || text.trim() === (initial ?? "")}>
          {initial ? t.updateReply : t.publishReply}
        </Button>
        {initial && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => {
              setText("");
              run(() => deleteReply(reviewId, listingId), m.toasts.replyDeleted);
            }}
          >
            {t.deleteReply}
          </Button>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-danger">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
