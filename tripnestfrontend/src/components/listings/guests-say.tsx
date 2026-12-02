import { CheckIcon, SparklesIcon } from "lucide-react";

/** "What guests say": the reviews in two sentences, written by the free local AI (see the API's ai module). */
export function GuestsSay({ summary, highlights, count }: { summary: string; highlights: string[]; count: number }) {
  return (
    <section aria-labelledby="guests-say-title" className="flex flex-col gap-4 rounded-3xl bg-mint/60 p-6">
      <h3 id="guests-say-title" className="flex items-center gap-2 text-lg font-extrabold text-forest">
        <SparklesIcon className="size-5" aria-hidden="true" />
        What guests say
      </h3>
      <p className="text-lg leading-relaxed text-ink">{summary}</p>
      {highlights.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Guests liked">
          {highlights.map((h) => (
            <li key={h} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-forest">
              <CheckIcon className="size-4" aria-hidden="true" />
              {h}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">
        Summary of {count} reviews, written by a free AI model running on TripNest&apos;s own server. The reviews themselves are
        below.
      </p>
    </section>
  );
}
