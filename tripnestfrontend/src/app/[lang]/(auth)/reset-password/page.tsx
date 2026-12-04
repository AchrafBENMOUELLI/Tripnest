import { Suspense } from "react";
import type { Metadata } from "next";
import { getMessages } from "@/i18n/server";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).auth.resetTitle };
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
