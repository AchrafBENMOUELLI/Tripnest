import { Suspense } from "react";
import type { Metadata } from "next";
import { getMessages } from "@/i18n/server";
import { VerifyEmail } from "@/components/auth/verify-email";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).verifyEmail.title };
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}
