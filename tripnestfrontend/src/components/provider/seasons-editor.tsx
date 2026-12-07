"use client";

import { useId, useState, useTransition } from "react";
import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/shared/toaster";
import { useMessages } from "@/i18n/client";
import { addSeason, removeSeason } from "@/lib/actions/seasons";
import { formatPrice } from "@/lib/format";
import type { Season } from "@/types";

const input =
  "h-11 w-full rounded-xl border border-input bg-card px-3 text-[0.9375rem] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** The host's seasonal prices for one stay: the list, a delete button each, and a form to add one. */
export function SeasonsEditor({
  listingId,
  seasons,
  currency,
  today,
}: {
  listingId: number;
  /** dates: "Jul 1 – Aug 31, 2027", formatted by the page. */
  seasons: (Season & { dates: string })[];
  currency: string;
  today: string;
}) {
  const m = useMessages();
  const t = m.seasons;
  const uid = useId();
  const empty = { name: "", startDate: "", endDate: "", price: "" };
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 sm:p-7" aria-labelledby={`${uid}-title`}>
      <div className="flex flex-col gap-1">
        <h2 id={`${uid}-title`} className="text-lg font-extrabold">
          {t.title}
        </h2>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
      </div>

      {seasons.length === 0 ? (
        <p className="text-muted-foreground">{t.none}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border">
          {seasons.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex flex-col">
                <span className="font-bold">{s.name}</span>
                <span className="text-sm text-muted-foreground">
                  {s.dates} · {t.perNight(formatPrice(s.price, currency, m.locale))}
                </span>
              </div>
              <DeleteSeason listingId={listingId} season={s} />
            </li>
          ))}
        </ul>
      )}

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          startTransition(async () => {
            const result = await addSeason(listingId, form);
            if (!result.ok) return setError(result.error);
            toast.success(m.toasts.seasonAdded);
            setForm(empty);
          });
        }}
        className="flex flex-col gap-3"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}-name`} className="text-sm font-bold">
              {t.name}
            </label>
            <input id={`${uid}-name`} value={form.name} onChange={set("name")} maxLength={60} placeholder={t.namePlaceholder} className={input} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}-price`} className="text-sm font-bold">
              {t.price(currency)}
            </label>
            <input id={`${uid}-price`} type="number" min={1} step="0.01" inputMode="decimal" value={form.price} onChange={set("price")} className={input} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}-from`} className="text-sm font-bold">
              {t.from}
            </label>
            <input
              id={`${uid}-from`}
              type="date"
              min={today}
              value={form.startDate}
              onChange={(e) =>
                setForm({ ...form, startDate: e.target.value, endDate: form.endDate && e.target.value > form.endDate ? "" : form.endDate })
              }
              className={input}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}-to`} className="text-sm font-bold">
              {t.to}
            </label>
            <input id={`${uid}-to`} type="date" min={form.startDate || today} value={form.endDate} onChange={set("endDate")} className={input} />
          </div>
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-danger-bg px-3 py-2 text-sm font-semibold text-danger">
            {error}
          </p>
        )}
        <Button type="submit" variant="outline" className="self-start" disabled={pending}>
          {pending ? t.adding : t.add}
        </Button>
      </form>
    </section>
  );
}

function DeleteSeason({ listingId, season }: { listingId: number; season: Season }) {
  const m = useMessages();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={pending}
      aria-label={m.seasons.remove(season.name)}
      onClick={() =>
        startTransition(async () => {
          const result = await removeSeason(listingId, season.id);
          if (result.ok) toast.success(m.toasts.seasonRemoved);
          else toast.error(result.error);
        })
      }
    >
      <Trash2Icon aria-hidden="true" />
    </Button>
  );
}
