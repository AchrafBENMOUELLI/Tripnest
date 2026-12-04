import { Suspense } from "react";
import type { Metadata } from "next";
import { ListingForm } from "@/components/provider/listing-form";
import { PageHeader } from "@/components/workspace/page-header";
import { getMessages } from "@/i18n/server";
import { api } from "@/lib/api";
import type { Destination } from "@/types";
import { FormSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).host.newTitle };
}

async function NewListingForm() {
  const destinations = await api<Destination[]>("/destinations");
  return <ListingForm listing={null} destinations={destinations} />;
}

export default async function NewListingPage() {
  const t = (await getMessages()).host;
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <PageHeader title={t.newTitle} description={t.newIntro} />
      <Suspense fallback={<FormSkeleton sections={3} fields={2} />}>
        <NewListingForm />
      </Suspense>
    </div>
  );
}
