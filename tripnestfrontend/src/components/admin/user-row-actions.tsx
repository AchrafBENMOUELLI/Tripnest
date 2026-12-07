"use client";

import { useState, useTransition } from "react";
import { ShieldOffIcon, Trash2Icon } from "lucide-react";
import { deleteUser, setUserRole, turnOffTwoFactor } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/shared/select-field";
import { toast } from "@/components/shared/toaster";
import type { Role } from "@/types";

const roles: { value: Role; label: string }[] = [
  { value: "TRAVELER", label: "Traveler" },
  { value: "PROVIDER", label: "Host" },
  { value: "ADMIN", label: "Admin" },
];

export function UserRowActions({
  id,
  name,
  role,
  isSelf,
  twoFactor,
}: {
  id: number;
  name: string;
  role: Role;
  isSelf: boolean;
  twoFactor: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState<"delete" | "twoFactor" | null>(null);

  function run(action: () => Promise<{ ok: boolean; error?: string }>, done: string) {
    startTransition(async () => {
      const r = await action();
      if (r.ok) toast.success(done);
      else toast.error(r.error ?? "Something went wrong.");
      setConfirming(null);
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
          onValueChange={(v) => run(() => setUserRole(id, v as Role), `${name} is now ${roles.find((r) => r.value === v)?.label.toLowerCase() ?? v}.`)}
          options={roles}
          variant="compact"
        />
        {confirming === "twoFactor" ? (
          <>
            <Button
              size="sm"
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => turnOffTwoFactor(id), `Two-step sign-in is off for ${name}. They were told by email.`)}
            >
              Turn off {name}&apos;s two-step sign-in?
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
              Keep it
            </Button>
          </>
        ) : (
          twoFactor &&
          !isSelf && (
            <Button size="sm" variant="ghost" onClick={() => setConfirming("twoFactor")} aria-label={`Turn off two-step sign-in for ${name}`} title="Turn off two-step sign-in">
              <ShieldOffIcon aria-hidden="true" />
            </Button>
          )
        )}
        {!isSelf &&
          confirming !== "twoFactor" &&
          (confirming === "delete" ? (
            <>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteUser(id), `${name} was deleted.`)}>
                Delete {name}?
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                Keep
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirming("delete")} aria-label={`Delete ${name}`}>
              <Trash2Icon aria-hidden="true" />
            </Button>
          ))}
      </div>
      {isSelf && <p className="text-xs text-muted-foreground">That&apos;s you</p>}
    </div>
  );
}
