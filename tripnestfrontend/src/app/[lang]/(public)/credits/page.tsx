import type { Metadata } from "next";
import { getMessages } from "@/i18n/server";
import credits from "@/lib/photo-credits.json";

export async function generateMetadata(): Promise<Metadata> {
  const t = (await getMessages()).credits;
  return { title: t.title, description: t.description };
}

/** The seed photos come from Wikimedia Commons; their licenses ask us to credit the authors. */
export default async function CreditsPage() {
  const t = (await getMessages()).credits;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 pt-10 pb-20 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{t.title}</h1>
        <p className="leading-relaxed text-muted-foreground">
          {t.intro}{" "}
          <a href="https://commons.wikimedia.org" className="font-semibold text-forest underline">
            Wikimedia Commons
          </a>{" "}
          {t.introEnd}
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-white">
        {credits.map((c) => (
          <li key={c.page} className="flex flex-col gap-0.5 p-4">
            <a href={c.page} className="font-semibold break-words hover:text-forest hover:underline">
              {c.file.replace(/\.[a-z]+$/i, "")}
            </a>
            <span className="text-sm text-muted-foreground">
              {c.author} · {c.license}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
