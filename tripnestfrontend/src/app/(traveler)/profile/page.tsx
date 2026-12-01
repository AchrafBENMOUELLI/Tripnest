import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile/profile-form";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Profile" };

const roleLabel = { TRAVELER: "Traveler", PROVIDER: "Host", ADMIN: "Admin" } as const;
const monthYear = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

async function Profile() {
  const me = await getCurrentUser();
  if (!me) redirect("/login?next=/profile");
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col items-start gap-3 rounded-3xl border border-border bg-white p-6">
        <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-forest text-xl font-bold text-white">
          {me.firstName[0]}
          {me.lastName[0]}
        </span>
        <div>
          <p className="text-lg font-bold">
            {me.firstName} {me.lastName}
          </p>
          <p className="break-all text-sm text-muted-foreground">{me.email}</p>
        </div>
        <Badge variant="secondary">{roleLabel[me.role]}</Badge>
        {me.createdAt && <p className="text-sm text-muted-foreground">Member since {monthYear.format(new Date(me.createdAt))}</p>}
      </div>
      <div className="rounded-3xl border border-border bg-white p-6 sm:p-8">
        <h2 className="pb-5 text-xl font-extrabold">Personal details</h2>
        <ProfileForm firstName={me.firstName} lastName={me.lastName} phone={me.phone ?? ""} />
        <p className="pt-6 text-sm text-muted-foreground">Your email is your sign-in and can&apos;t be changed here.</p>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">Profile</h1>
      <Suspense fallback={<Skeleton className="h-80 rounded-3xl" />}>
        <Profile />
      </Suspense>
    </div>
  );
}
