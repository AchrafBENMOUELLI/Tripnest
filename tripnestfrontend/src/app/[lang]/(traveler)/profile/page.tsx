import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile/profile-form";
import { TwoFactorSection } from "@/components/profile/two-factor-section";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { getMessages } from "@/i18n/server";
import { formatMonth } from "@/lib/dates";
import { authApi, getCurrentUser } from "@/lib/session";
import { FormSkeleton } from "@/components/shared/skeletons";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).profile.title };
}

async function Profile() {
  const [me, m] = await Promise.all([getCurrentUser(), getMessages()]);
  const t = m.profile;
  if (!me) redirect("/login?next=/profile");
  const twoFactor = await authApi<{ enabled: boolean; recoveryCodesLeft: number }>("/auth/two-factor", { cache: "no-store" });
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col items-start gap-3 rounded-3xl border border-border bg-white p-6">
        <UserAvatar user={me} className="size-16 text-xl" />
        <div>
          <p className="text-lg font-bold">
            {me.firstName} {me.lastName}
          </p>
          <p className="break-all text-sm text-muted-foreground">{me.email}</p>
        </div>
        <Badge variant="secondary">{t.roles[me.role]}</Badge>
        {me.createdAt && <p className="text-sm text-muted-foreground">{t.memberSince(formatMonth(me.createdAt, m.locale))}</p>}
      </div>
      <div className="rounded-3xl border border-border bg-white p-6 sm:p-8">
        <h2 className="pb-5 text-xl font-extrabold">{t.details}</h2>
        <ProfileForm firstName={me.firstName} lastName={me.lastName} phone={me.phone ?? ""} avatarUrl={me.avatarUrl ?? ""} />
        <p className="pt-6 text-sm text-muted-foreground">{t.emailNote}</p>
      </div>
      <div className="lg:col-start-2">
        <TwoFactorSection enabled={twoFactor.enabled} codesLeft={twoFactor.recoveryCodesLeft} email={me.email} />
      </div>
    </div>
  );
}

export default async function ProfilePage() {
  const m = await getMessages();
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-4xl tracking-[-0.02em] sm:text-5xl">{m.profile.title}</h1>
      <Suspense fallback={<FormSkeleton sections={1} fields={3} />}>
        <Profile />
      </Suspense>
    </div>
  );
}
