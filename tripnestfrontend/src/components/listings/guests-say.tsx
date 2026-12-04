import { CheckIcon, SparklesIcon } from "lucide-react";
import { getMessages } from "@/i18n/server";

/** "What guests say": the reviews in two sentences, written by the free local AI (see the API's ai module). */
export async function GuestsSay({ summary, highlights, count }: { summary: string; highlights: string[]; count: number }) {
  const m = await getMessages();
  return (
    <section aria-labelledby="guests-say-title" className="flex flex-col gap-4 rounded-3xl bg-mint/60 p-6">
      <h3 id="guests-say-title" className="flex items-center gap-2 text-lg font-extrabold text-forest">
        <SparklesIcon className="size-5" aria-hidden="true" />
        {m.reviews.guestsSay}
      </h3>
      <p lang="en" dir="ltr" className="text-lg leading-relaxed text-ink">
        {summary}
      </p>
      {highlights.length > 0 && (
        <ul lang="en" dir="ltr" className="flex flex-wrap gap-2" aria-label={m.reviews.guestsLiked}>
          {highlights.map((h) => (
            <li key={h} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-forest">
              <CheckIcon className="size-4" aria-hidden="true" />
              {h}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">{m.reviews.summaryNote(count)}</p>
    </section>
  );
}
