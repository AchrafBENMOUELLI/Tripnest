"use client";

import { useState, useTransition } from "react";
import { approveReview } from "@/lib/actions/reviews";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/shared/toaster";

/** Publishes a review the review check held back. */
export function ApproveReviewButton({ id }: { id: number }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await approveReview(id);
            if (r.ok) toast.success("Review published.");
            else setError(r.error);
          })
        }
      >
        {pending ? "Publishing…" : "Publish"}
      </Button>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
