import { Suspense } from "react";
import Link from "next/link";
import { CalendarCheckIcon, CompassIcon, CreditCardIcon } from "lucide-react";
import {
  CountriesGrid,
  CountriesGridSkeleton,
  DestinationsRow,
  DestinationsRowSkeleton,
  ListingsGrid,
  ListingsGridSkeleton,
} from "@/components/home/sections";
import { SearchForm } from "@/components/home/search-form";
import { Photo } from "@/components/shared/photo";
import { SectionHeading } from "@/components/shared/section-heading";
import { buttonVariants } from "@/components/ui/button";
import { getMessages } from "@/i18n/server";

const HERO_PHOTO =
  "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Hammamet-Sud_beach_R03.jpg/1920px-Hammamet-Sud_beach_R03.jpg";

const promiseIcons = [CalendarCheckIcon, CreditCardIcon, CompassIcon];

export default async function HomePage() {
  const t = (await getMessages()).home;
  const promises = t.promises.map((p, i) => ({ ...p, icon: promiseIcons[i] }));
  return (
    <>
      {/* Hero: serif headline (the Atlas touch) + search at the center (Horizon) */}
      <section className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 pt-14 text-center sm:px-6 sm:pt-20 lg:px-8">
        <h1 className="max-w-4xl font-display text-5xl leading-[1.02] tracking-[-0.02em] sm:text-6xl lg:text-7xl">
          {t.hero} <em className="text-forest">{t.heroEm}</em>
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
          {t.heroText}
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        {/* Hero photo: Mediterranean coastline (Hammamet) from Wikimedia Commons, credited on /credits */}
        <Photo src={HERO_PHOTO} alt={t.heroAlt} seed={2} className="h-64 rounded-[32px] sm:h-80 lg:h-[420px]" />
        <SearchForm className="relative mx-auto -mt-16 max-w-4xl sm:-mt-20" />
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-20 sm:px-6 lg:px-8">
        <SectionHeading title={t.byCountry} description={t.byCountryText} />
        <Suspense fallback={<CountriesGridSkeleton />}>
          <CountriesGrid />
        </Suspense>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-20 sm:px-6 lg:px-8">
        <SectionHeading title={t.popular} href="/destinations" linkLabel={t.seeAll} />
        <Suspense fallback={<DestinationsRowSkeleton />}>
          <DestinationsRow />
        </Suspense>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-20 sm:px-6 lg:px-8">
        <SectionHeading title={t.stays} href="/listings?type=STAY" linkLabel={t.seeAll} />
        <Suspense fallback={<ListingsGridSkeleton />}>
          <ListingsGrid type="STAY" />
        </Suspense>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-20 sm:px-6 lg:px-8">
        <SectionHeading
          title={t.experiences}
          description={t.experiencesText}
          href="/listings?type=EXPERIENCE"
          linkLabel={t.seeAll}
        />
        <Suspense fallback={<ListingsGridSkeleton />}>
          <ListingsGrid type="EXPERIENCE" />
        </Suspense>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <ul className="grid gap-8 sm:grid-cols-3">
          {promises.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex flex-col gap-3">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-mint text-forest">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="text-lg font-bold">{title}</h3>
              <p className="leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[28px] bg-brand p-8 text-on-brand sm:p-12">
          <div className="flex max-w-2xl flex-col gap-3">
            <h2 className="font-display text-3xl tracking-[-0.01em] sm:text-4xl">{t.hostTitle}</h2>
            <p className="text-lg leading-relaxed text-[#d6e4db]">
              {t.hostText}
            </p>
          </div>
          <Link href="/register?role=PROVIDER" className={buttonVariants({ variant: "ghost", size: "lg", className: "bg-[#eadfcb] text-[#16201b] hover:bg-white hover:text-[#16201b]" /* on the deep green band: the same in both themes */ })}>
            {t.startHosting}
          </Link>
        </div>
      </section>
    </>
  );
}
