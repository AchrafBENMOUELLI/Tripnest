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

const HERO_PHOTO =
  "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Hammamet-Sud_beach_R03.jpg/1920px-Hammamet-Sud_beach_R03.jpg";

const promises = [
  {
    icon: CalendarCheckIcon,
    title: "Real availability",
    text: "Dates that are already booked can't be booked twice. What you see is what's free.",
  },
  {
    icon: CreditCardIcon,
    title: "Book now, pay when ready",
    text: "Hold your booking, pay from your account, and cancel for a refund.",
  },
  {
    icon: CompassIcon,
    title: "Trips, not just bookings",
    text: "Group stays and experiences into a trip and see every day at a glance.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero: serif headline (the Atlas touch) + search at the center (Horizon) */}
      <section className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 pt-14 text-center sm:px-6 sm:pt-20 lg:px-8">
        <h1 className="max-w-4xl font-display text-5xl leading-[1.02] tracking-[-0.02em] sm:text-6xl lg:text-7xl">
          Stays and experiences, <em className="text-forest">all in one trip.</em>
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
          Find places to stay and things to do with local hosts, then plan your days in one place.
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        {/* Hero photo: Mediterranean coastline (Hammamet) from Wikimedia Commons, credited on /credits */}
        <Photo src={HERO_PHOTO} alt="Turquoise sea and a sandy beach on the Mediterranean coast" seed={2} className="h-64 rounded-[32px] sm:h-80 lg:h-[420px]" />
        <SearchForm className="relative mx-auto -mt-16 max-w-4xl sm:-mt-20" />
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-20 sm:px-6 lg:px-8">
        <SectionHeading title="Explore by country" description="Every country, its destinations and prices in its own currency." />
        <Suspense fallback={<CountriesGridSkeleton />}>
          <CountriesGrid />
        </Suspense>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-20 sm:px-6 lg:px-8">
        <SectionHeading title="Popular destinations" href="/destinations" />
        <Suspense fallback={<DestinationsRowSkeleton />}>
          <DestinationsRow />
        </Suspense>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-20 sm:px-6 lg:px-8">
        <SectionHeading title="Stays travelers love" href="/listings?type=STAY" />
        <Suspense fallback={<ListingsGridSkeleton />}>
          <ListingsGrid type="STAY" />
        </Suspense>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-20 sm:px-6 lg:px-8">
        <SectionHeading
          title="Experiences with locals"
          description="Food walks, desert tours, workshops and more."
          href="/listings?type=EXPERIENCE"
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
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[28px] bg-forest p-8 text-white sm:p-12">
          <div className="flex max-w-2xl flex-col gap-3">
            <h2 className="font-display text-3xl tracking-[-0.01em] sm:text-4xl">Host a stay or an experience</h2>
            <p className="text-lg leading-relaxed text-[#d6e4db]">
              Publish your listings, follow your bookings and revenue, and read your reviews from one dashboard.
            </p>
          </div>
          <Link href="/register?role=PROVIDER" className={buttonVariants({ variant: "ghost", size: "lg", className: "bg-sand text-ink hover:bg-white hover:text-ink" })}>
            Start hosting
          </Link>
        </div>
      </section>
    </>
  );
}
