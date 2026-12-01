"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { EyeIcon, EyeOffIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { deleteListing, setListingActive } from "@/lib/actions/listings";
import { Button, buttonVariants } from "@/components/ui/button";

/** Edit / Hide-Show / Delete for a listing row. Admins (editable=false) moderate without the host's edit form. */
export function ListingRowActions({
  id,
  title,
  isActive,
  editable = true,
}: {
  id: number;
  title: string;
  isActive: boolean;
  editable?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error ?? "Something went wrong.");
      setConfirmDelete(false);
    });
  }

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <div className="flex flex-wrap gap-2">
        {confirmDelete ? (
          <>
            <Button
              size="sm"
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => deleteListing(id))}
            >
              Yes, delete
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => setConfirmDelete(false)}
            >
              Keep it
            </Button>
          </>
        ) : (
          <>
            {editable && (
              <Link
                href={`/provider/listings/${id}/edit`}
                className={buttonVariants({ size: "sm", variant: "outline" })}
                aria-label={`Edit ${title}`}
              >
                <PencilIcon data-icon="inline-start" aria-hidden="true" />
                Edit
              </Link>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => run(() => setListingActive(id, !isActive))}
              aria-label={`${isActive ? "Hide" : "Show"} ${title}`}
            >
              {isActive ? (
                <EyeOffIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <EyeIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {isActive ? "Hide" : "Show"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => setConfirmDelete(true)}
              aria-label={`Delete ${title}`}
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
