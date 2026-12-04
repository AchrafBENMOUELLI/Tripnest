"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/shared/select-field";
import { useMessages } from "@/i18n/client";
import { closeDays, reopenDays } from "@/lib/actions/calendar";

/** Switches the calendar to another of the host's listings (same month). */
export function CalendarListingPicker({ listings, value, month }: { listings: { id: number; title: string }[]; value: number; month: string }) {
  const router = useRouter();
  const m = useMessages();
  const uid = useId();
  return (
    <div className="flex min-w-64 flex-col gap-1.5">
      <label htmlFor={`${uid}-listing`} className="text-sm font-bold">
        {m.calendar.listing}
      </label>
      <SelectField
        id={`${uid}-listing`}
        value={String(value)}
        onValueChange={(id) => router.push(`/provider/calendar?listing=${id}&month=${month}`)}
        options={listings.map((l) => ({ value: String(l.id), label: l.title }))}
      />
    </div>
  );
}

const input =
  "h-11 w-full rounded-xl border border-input bg-white px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function CloseDaysForm({ listingId, today }: { listingId: number; today: string }) {
  const m = useMessages();
  const t = m.calendar;
  const uid = useId();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await closeDays(listingId, start, end || start, reason);
          if (!result.ok) return setError(result.error);
          setStart("");
          setEnd("");
          setReason("");
        });
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-from`} className="text-sm font-bold">
            {t.from}
          </label>
          <input
            id={`${uid}-from`}
            type="date"
            min={today}
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              if (end && e.target.value > end) setEnd("");
            }}
            className={input}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-to`} className="text-sm font-bold">
            {t.to}
          </label>
          <input id={`${uid}-to`} type="date" min={start || today} value={end} onChange={(e) => setEnd(e.target.value)} className={input} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-reason`} className="text-sm font-bold">
          {t.reason}
        </label>
        <input
          id={`${uid}-reason`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          placeholder={t.reasonPlaceholder}
          className={input}
        />
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || !start}>
        {pending ? t.closing : t.close}
      </Button>
    </form>
  );
}

export function ReopenButton({ listingId, blockId }: { listingId: number; blockId: number }) {
  const m = useMessages();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <span className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await reopenDays(listingId, blockId);
            setError(result.ok ? null : result.error);
          })
        }
      >
        {m.calendar.reopen}
      </Button>
      {error && (
        <span role="alert" className="text-sm font-semibold text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
