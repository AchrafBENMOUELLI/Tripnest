"use client";

import { useId, useState, useTransition } from "react";
import { LogOutIcon, UserPlusIcon, XIcon } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { inviteToTrip, removeFromTrip } from "@/lib/actions/trips";
import type { Person } from "@/types";

/**
 * Who's on the trip. The owner invites friends by email and can remove them;
 * a friend sees everyone and can leave.
 */
export function TripPeople({ tripId, owner, members, meId }: { tripId: number; owner: Person; members: Person[]; meId: number }) {
  const m = useMessages();
  const t = m.trips;
  const isOwner = owner.id === meId;
  const uid = useId();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [pending, startTransition] = useTransition();

  const name = (p: Person) => `${p.firstName} ${p.lastName}`;
  const row = (p: Person, role?: string) => (
    <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white p-2 pe-3">
      <UserAvatar user={p} className="size-10 text-sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">
          {name(p)}
          {p.id === meId && <span className="font-normal text-muted-foreground"> ({t.you})</span>}
        </span>
        {role && <span className="text-xs font-semibold text-forest">{role}</span>}
      </span>
      {isOwner && p.id !== meId && (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await removeFromTrip(tripId, p.id, false);
              setMessage(r.ok ? null : { ok: false, text: r.error });
            })
          }
          aria-label={t.removePerson(p.firstName)}
          className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-danger disabled:opacity-50"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      )}
    </li>
  );

  return (
    <section aria-labelledby={`${uid}-people`} className="flex flex-col gap-4 rounded-3xl bg-muted/60 p-5">
      <h2 id={`${uid}-people`} className="text-lg font-extrabold">
        {t.people}
      </h2>
      <ul className="flex flex-col gap-2">
        {row(owner, t.owner)}
        {members.map((p) => row(p))}
      </ul>

      {isOwner ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMessage(null);
            startTransition(async () => {
              const r = await inviteToTrip(tripId, email);
              if (r.ok) setEmail("");
              setMessage(r.ok ? { ok: true, text: t.invited(r.name) } : { ok: false, text: r.error });
            });
          }}
          className="flex flex-col gap-2"
        >
          <label htmlFor={`${uid}-email`} className="text-sm font-bold">
            {t.inviteTitle}
          </label>
          <p className="text-sm text-muted-foreground">{t.inviteHint}</p>
          <div className="flex gap-2">
            <input
              id={`${uid}-email`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.emailPlaceholder}
              autoComplete="email"
              aria-label={t.friendEmail}
              className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-white px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <Button type="submit" disabled={pending || !email.trim()}>
              <UserPlusIcon data-icon="inline-start" aria-hidden="true" />
              {pending ? t.inviting : t.invite}
            </Button>
          </div>
        </form>
      ) : confirmLeave ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">{t.confirmLeave}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              size="sm"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await removeFromTrip(tripId, meId, true);
                  if (!r.ok) setMessage({ ok: false, text: r.error });
                })
              }
            >
              {t.yesLeave}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmLeave(false)}>
              {m.common.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" size="sm" className="self-start" onClick={() => setConfirmLeave(true)}>
          <LogOutIcon data-icon="inline-start" aria-hidden="true" />
          {t.leave}
        </Button>
      )}

      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-sm font-semibold text-forest" : "text-sm font-semibold text-danger"}>
          {message.text}
        </p>
      )}
    </section>
  );
}
