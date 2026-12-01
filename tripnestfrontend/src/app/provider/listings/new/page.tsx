import { Suspense } from "react";
import type { Metadata } from "next";
import { ListingForm } from "@/components/provider/listing-form";
import { PageHeader } from "@/components/workspace/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { Destination } from "@/types";

export const metadata: Metadata = { title: "New listing" };

async function NewListingForm() {
  const destinations = await api<Destination[]>("/destinations");
  return <ListingForm listing={null} destinations={destinations} />;
}

export default function NewListingPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <PageHeader title="New listing" description="It appears in search as soon as you publish it." />
      <Suspense fallback={<Skeleton className="h-[640px] rounded-3xl" />}>
        <NewListingForm />
      </Suspense>
    </div>
  );
}
