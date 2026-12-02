"use client";

import { useState, useTransition } from "react";
import { Trash2Icon } from "lucide-react";
import { deleteUser, setUserRole } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/shared/select-field";
import type { Role } from "@/types";

const roles: { value: Role; label: string }[] = [
  { value: "TRAVELER", label: "Traveler" },
  { value: "PROVIDER", label: "Host" },
  { value: "ADMIN", label: "Admin" },
];

export function UserRowActions({ id, name, role, isSelf }: { id: number; name: string; role: Role; isSelf: boolean }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const r = await action();
      if (!r.ok) setError(r.error ?? "Something went wrong.");
      setConfirming(false);
    });
  }

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`role-${id}`} className="sr-only">
          Role of {name}
        </label>
        <SelectField
          id={`role-${id}`}
          value={role}
          disabled={isSelf || pending}
          onValueChange={(v) => run(() => setUserRole(id, v as Role))}
          options={roles}
          variant="compact"
        />
        {!isSelf &&
          (confirming ? (
            <>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteUser(id))}>
                Delete {name}?
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Keep
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Delete ${name}`}>
              <Trash2Icon aria-hidden="true" />
            </Button>
          ))}
      </div>
      {isSelf && <p className="text-xs text-muted-foreground">That&apos;s you</p>}
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
